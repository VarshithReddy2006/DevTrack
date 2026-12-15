// src/shared/search/providers/redisSearchProvider.ts
// Redis-backed cross-process search provider sharing indexed documents and tombstones
// across API and worker processes while preserving InMemorySearchProvider scoring semantics.

import type Redis from 'ioredis';
import { getRedisClient } from '../../redis/client.js';
import { logger } from '../../logger.js';
import type {
  ISearchProvider,
  SearchDocument,
  SearchOptions,
  SearchResult,
} from '../searchClient.types.js';
import { searchDocuments } from './inMemorySearchProvider.js';

export const DEFAULT_REDIS_SEARCH_KEY_PREFIX = 'devtrack:search:';
export const DEFAULT_REDIS_SEARCH_COMMAND_TIMEOUT_MS = 5000;
const MAX_REDIS_LUA_BATCH_ITEMS = 500;

export const INDEX_DOCUMENTS_LUA_SCRIPT = `
local docsKey = KEYS[1]
local tombstonesKey = KEYS[2]
local indicesKey = KEYS[3]
local indexName = ARGV[1]
local wrote = 0

for i = 2, #ARGV, 3 do
  local id = ARGV[i]
  local docUpdatedAt = tonumber(ARGV[i + 1])
  local serialized = ARGV[i + 2]
  local skip = false

  if docUpdatedAt == nil then
    skip = true
  end

  if not skip then
    local existingRaw = redis.call("hget", docsKey, id)
    if existingRaw then
      local ok, existing = pcall(cjson.decode, existingRaw)
      if ok and type(existing) == "table" and type(existing["updatedAt"]) == "number" then
        if docUpdatedAt < existing["updatedAt"] then
          skip = true
        end
      end
    end
  end

  if not skip then
    local tombstoneRaw = redis.call("hget", tombstonesKey, id)
    if tombstoneRaw then
      local tombstoneTime = tonumber(tombstoneRaw)
      if tombstoneTime ~= nil and docUpdatedAt <= tombstoneTime then
        skip = true
      elseif tombstoneTime ~= nil and docUpdatedAt > tombstoneTime then
        redis.call("hdel", tombstonesKey, id)
      end
    end
  end

  if not skip then
    redis.call("hset", docsKey, id, serialized)
    wrote = wrote + 1
  end
end

if wrote > 0 then
  redis.call("sadd", indicesKey, indexName)
end

return wrote
`.trim();

export const DELETE_DOCUMENTS_LUA_SCRIPT = `
local docsKey = KEYS[1]
local tombstonesKey = KEYS[2]
local indicesKey = KEYS[3]
local indexName = ARGV[1]
local deleted = 0

for i = 2, #ARGV, 2 do
  local id = ARGV[i]
  local tombstoneTime = tonumber(ARGV[i + 1])
  local skip = false

  if tombstoneTime == nil then
    skip = true
  end

  if not skip then
    local existingRaw = redis.call("hget", docsKey, id)
    if existingRaw then
      local ok, existing = pcall(cjson.decode, existingRaw)
      if ok and type(existing) == "table" and type(existing["updatedAt"]) == "number" then
        if tombstoneTime < existing["updatedAt"] then
          skip = true
        end
      end
    end
  end

  if not skip then
    redis.call("hdel", docsKey, id)
    local prevTombRaw = redis.call("hget", tombstonesKey, id)
    local prevTomb = prevTombRaw and tonumber(prevTombRaw) or nil
    if prevTomb == nil or tombstoneTime > prevTomb then
      redis.call("hset", tombstonesKey, id, tostring(tombstoneTime))
    end
    deleted = deleted + 1
  end
end

if deleted > 0 then
  redis.call("sadd", indicesKey, indexName)
end

return deleted
`.trim();

export interface RedisSearchProviderOptions {
  client?: Redis;
  keyPrefix?: string;
  commandTimeoutMs?: number;
}

export class RedisSearchProvider implements ISearchProvider {
  readonly name = 'redis';

  private readonly clientOverride: Redis | null;
  private readonly keyPrefix: string;
  private readonly commandTimeoutMs: number;

  constructor(options: RedisSearchProviderOptions = {}) {
    this.clientOverride = options.client ?? null;
    this.keyPrefix = options.keyPrefix ?? DEFAULT_REDIS_SEARCH_KEY_PREFIX;
    this.commandTimeoutMs =
      typeof options.commandTimeoutMs === 'number' && Number.isFinite(options.commandTimeoutMs) && options.commandTimeoutMs >= 0
        ? options.commandTimeoutMs
        : DEFAULT_REDIS_SEARCH_COMMAND_TIMEOUT_MS;
  }

  private getClient(): Redis {
    return this.clientOverride || getRedisClient();
  }

  /**
   * Bounds Redis command execution so offline/disconnected ioredis clients with
   * maxRetriesPerRequest=null cannot stall API search requests or startup hydration indefinitely.
   */
  private async runRedisCommand<T>(redis: Redis, operation: () => Promise<T>): Promise<T> {
    const status = (redis as { status?: unknown }).status;
    if (status === 'end' || status === 'close') {
      throw new Error(`Redis search client is not connected (status: ${status})`);
    }
    if (this.commandTimeoutMs <= 0) {
      return operation();
    }

    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      return await Promise.race([
        operation(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            reject(new Error(`Redis search command timed out after ${this.commandTimeoutMs}ms`));
          }, this.commandTimeoutMs);
          if (typeof timer.unref === 'function') {
            timer.unref();
          }
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
  }

  private docsKey(index: string): string {
    return `${this.keyPrefix}idx:${index}:docs`;
  }

  private tombstonesKey(index: string): string {
    return `${this.keyPrefix}idx:${index}:tombstones`;
  }

  private indicesKey(): string {
    return `${this.keyPrefix}indices`;
  }

  private parseDoc(raw: string | null | undefined): SearchDocument | null {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw);
      if (
        !parsed ||
        typeof parsed !== 'object' ||
        typeof (parsed as SearchDocument).id !== 'string' ||
        typeof (parsed as SearchDocument).type !== 'string' ||
        typeof (parsed as SearchDocument).title !== 'string' ||
        ((parsed as SearchDocument).description !== undefined &&
          typeof (parsed as SearchDocument).description !== 'string')
      ) {
        return null;
      }
      return parsed as SearchDocument;
    } catch {
      return null;
    }
  }

  async indexDocument(index: string, id: string, doc: SearchDocument): Promise<void> {
    await this.indexDocuments(index, [{ id, doc }]);
  }

  async indexDocuments(index: string, docs: Array<{ id: string; doc: SearchDocument }>): Promise<void> {
    if (!index || typeof index !== 'string') {
      throw new Error('Index name must be a non-empty string');
    }
    if (!Array.isArray(docs)) {
      throw new Error('docs must be an array');
    }
    if (docs.length === 0) return;

    const prepared: Array<{ id: string; updatedAt: number; serialized: string }> = [];
    const fallbackNow = Date.now();

    for (const item of docs) {
      if (!item || !item.id || typeof item.id !== 'string') {
        throw new Error('Document ID must be a non-empty string');
      }
      if (!item.doc || typeof item.doc !== 'object') {
        throw new Error('Document must be a valid object');
      }
      const normalizedId = String(item.id).trim();
      if (!normalizedId) {
        throw new Error('Document ID must be a non-empty string');
      }
      const docUpdatedAt =
        typeof item.doc.updatedAt === 'number' && Number.isFinite(item.doc.updatedAt)
          ? item.doc.updatedAt
          : fallbackNow;
      const storedDoc: SearchDocument = {
        ...item.doc,
        id: normalizedId,
        updatedAt: docUpdatedAt,
      };
      prepared.push({
        id: normalizedId,
        updatedAt: docUpdatedAt,
        serialized: JSON.stringify(storedDoc),
      });
    }

    const redis = this.getClient();
    const dKey = this.docsKey(index);
    const tKey = this.tombstonesKey(index);
    const iKey = this.indicesKey();

    for (let offset = 0; offset < prepared.length; offset += MAX_REDIS_LUA_BATCH_ITEMS) {
      const chunk = prepared.slice(offset, offset + MAX_REDIS_LUA_BATCH_ITEMS);
      const args: Array<string | number> = [index];
      for (const item of chunk) {
        args.push(item.id, String(item.updatedAt), item.serialized);
      }
      await this.runRedisCommand(redis, () =>
        redis.eval(INDEX_DOCUMENTS_LUA_SCRIPT, 3, dKey, tKey, iKey, ...args)
      );
    }
  }

  async deleteDocument(index: string, id: string, deletedAt?: number): Promise<void> {
    if (!index || !id) return;
    await this.deleteDocuments(index, [{ id, deletedAt }]);
  }

  async deleteDocuments(
    index: string,
    ids: Array<string | { id: string; deletedAt?: number }>
  ): Promise<void> {
    if (!index || !Array.isArray(ids) || ids.length === 0) return;

    const deletions = new Map<string, number>();
    const fallbackNow = Date.now();
    for (const item of ids) {
      if (typeof item === 'string') {
        const normalizedId = item.trim();
        if (normalizedId) {
          deletions.set(normalizedId, Math.max(deletions.get(normalizedId) ?? -Infinity, fallbackNow));
        }
      } else if (item && typeof item.id === 'string') {
        const normalizedId = item.id.trim();
        if (normalizedId) {
          const tombstoneTime =
            typeof item.deletedAt === 'number' && Number.isFinite(item.deletedAt)
              ? item.deletedAt
              : fallbackNow;
          deletions.set(normalizedId, Math.max(deletions.get(normalizedId) ?? -Infinity, tombstoneTime));
        }
      }
    }

    if (deletions.size === 0) return;

    const redis = this.getClient();
    const dKey = this.docsKey(index);
    const tKey = this.tombstonesKey(index);
    const iKey = this.indicesKey();
    const entries = Array.from(deletions.entries());

    for (let offset = 0; offset < entries.length; offset += MAX_REDIS_LUA_BATCH_ITEMS) {
      const chunk = entries.slice(offset, offset + MAX_REDIS_LUA_BATCH_ITEMS);
      const args: Array<string | number> = [index];
      for (const [id, tombstoneTime] of chunk) {
        args.push(id, String(tombstoneTime));
      }
      await this.runRedisCommand(redis, () =>
        redis.eval(DELETE_DOCUMENTS_LUA_SCRIPT, 3, dKey, tKey, iKey, ...args)
      );
    }
  }

  async search<T = SearchDocument>(
    index: string,
    query: string,
    options: SearchOptions = {}
  ): Promise<SearchResult<T>> {
    const redis = this.getClient();
    const rawMap = await this.runRedisCommand(redis, () => redis.hgetall(this.docsKey(index)));
    const docs: SearchDocument[] = [];

    if (rawMap && typeof rawMap === 'object') {
      for (const [id, raw] of Object.entries(rawMap)) {
        const parsed = this.parseDoc(raw);
        if (parsed) {
          docs.push(parsed);
        } else {
          logger.warn('[search.redis] Skipping malformed search document in Redis hash', {
            index,
            id,
          });
        }
      }
    }

    return searchDocuments<T>(docs, query, options);
  }

  async clear(index?: string): Promise<void> {
    const redis = this.getClient();
    if (index) {
      await this.runRedisCommand(redis, () =>
        redis.del(this.docsKey(index), this.tombstonesKey(index))
      );
      await this.runRedisCommand(redis, () => redis.srem(this.indicesKey(), index));
      return;
    }

    const indices = await this.runRedisCommand(redis, () => redis.smembers(this.indicesKey()));
    const keysToDelete: string[] = [this.indicesKey()];
    if (Array.isArray(indices)) {
      for (const idx of indices) {
        keysToDelete.push(this.docsKey(idx), this.tombstonesKey(idx));
      }
    }
    if (keysToDelete.length > 0) {
      await this.runRedisCommand(redis, () => redis.del(...keysToDelete));
    }
  }

  async healthCheck(): Promise<boolean> {
    try {
      const redis = this.getClient();
      const pong = await this.runRedisCommand(redis, () => redis.ping());
      return pong === 'PONG';
    } catch {
      return false;
    }
  }
}
