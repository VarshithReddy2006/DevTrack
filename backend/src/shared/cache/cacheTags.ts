// src/shared/cache/cacheTags.ts — Bounded in-memory tagged cache (zero Redis dependency).
// Preserves tag generation fencing so delayed fills cannot resurrect invalidated keys.

const MAX_TAGGED_ENTRIES = 1_000;

export const portfolioTag = (userId: string) => `user:${userId.toLowerCase()}`;

interface TaggedEntry {
  value: string;
  tag: string;
  expiresAt: number;
}

const entries = new Map<string, TaggedEntry>();
const tagGenerations = new Map<string, number>();
const tagKeys = new Map<string, Set<string>>();

export const WRITE_TAGGED_CACHE = '';
export const INVALIDATE_CACHE_TAG = '';

export async function readTaggedCache(
  key: string,
  tag: string
): Promise<{ value: string | null; generation: string } | null> {
  const generation = String(tagGenerations.get(tag) ?? 0);
  const entry = entries.get(key);
  if (!entry) return { value: null, generation };
  if (Date.now() >= entry.expiresAt) {
    entries.delete(key);
    tagKeys.get(entry.tag)?.delete(key);
    return { value: null, generation };
  }
  return { value: entry.value, generation };
}

export async function writeTaggedCache(
  key: string,
  tag: string,
  generation: string,
  value: string,
  ttl: number
): Promise<void> {
  const currentGen = String(tagGenerations.get(tag) ?? 0);
  if (currentGen !== generation) return;
  const ttlMs = Math.max(0, ttl) * 1000;
  if (ttlMs <= 0) return;

  if (entries.size >= MAX_TAGGED_ENTRIES && !entries.has(key)) {
    const oldest = entries.keys().next().value;
    if (oldest !== undefined) {
      const oldEntry = entries.get(oldest);
      entries.delete(oldest);
      if (oldEntry) tagKeys.get(oldEntry.tag)?.delete(oldest);
    }
  }
  entries.set(key, { value, tag, expiresAt: Date.now() + ttlMs });
  let set = tagKeys.get(tag);
  if (!set) {
    set = new Set();
    tagKeys.set(tag, set);
  }
  set.add(key);
}

export async function invalidateCacheTag(tag: string): Promise<void> {
  tagGenerations.set(tag, (tagGenerations.get(tag) ?? 0) + 1);
  const set = tagKeys.get(tag);
  if (set) {
    for (const k of set) {
      const e = entries.get(k);
      if (e?.tag === tag) entries.delete(k);
    }
    tagKeys.delete(tag);
  }
}

export async function discardTaggedCacheKey(key: string): Promise<void> {
  const entry = entries.get(key);
  entries.delete(key);
  if (entry) tagKeys.get(entry.tag)?.delete(key);
}

export async function invalidateTaggedCachePrefix(prefix: string): Promise<number> {
  let cleared = 0;
  const affectedTags = new Set<string>();
  for (const [k, entry] of entries.entries()) {
    if (k.startsWith(prefix)) {
      entries.delete(k);
      tagKeys.get(entry.tag)?.delete(k);
      affectedTags.add(entry.tag);
      cleared++;
    }
  }
  for (const tag of affectedTags) {
    tagGenerations.set(tag, (tagGenerations.get(tag) ?? 0) + 1);
  }
  return cleared;
}
