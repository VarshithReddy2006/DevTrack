// src/shared/search/searchHydration.ts
// Bounded startup hydration backfill from MongoDB into the active search provider.
// Ensures pre-existing eligible documents are searchable immediately after API or worker startup.

import mongoose, { type Connection } from 'mongoose';
import { logger } from '../logger.js';
import { mapDocumentToSearch } from './documentMappers.js';
import { getSearchClient } from './searchClient.js';
import type { ISearchProvider, SearchDocument, SearchEntityType } from './searchClient.types.js';

export const DEFAULT_HYDRATION_MAX_DOCS_PER_COLLECTION = 5000;
export const DEFAULT_HYDRATION_BATCH_SIZE = 500;

export interface HydrationCollectionConfig {
  collectionName: string;
  entityType: SearchEntityType;
  indexName: string;
  model: mongoose.Model<any>;
  queryFilter?: Record<string, unknown>;
}

export interface SearchHydrationOptions {
  provider?: ISearchProvider;
  connection?: Connection;
  collections?: HydrationCollectionConfig[];
  maxDocsPerCollection?: number;
  batchSize?: number;
  signal?: AbortSignal;
}

export interface SearchHydrationResult {
  hydrated: number;
  skipped: boolean;
  collections: Record<string, number>;
}

async function resolveModel(
  conn: Connection,
  modelName: string,
  loader: () => Promise<mongoose.Model<any>>
): Promise<mongoose.Model<any>> {
  const existing = conn.models?.[modelName] ?? mongoose.models[modelName];
  if (existing) {
    return existing;
  }
  return loader();
}

export async function getDefaultHydrationCollections(
  conn: Connection = mongoose.connection
): Promise<HydrationCollectionConfig[]> {
  const [DsaProblem, PublicProfile, VerifiedProject] = await Promise.all([
    resolveModel(conn, 'DsaProblem', async () => (await import('../../db/models/dsaProblem.model.js')).DsaProblem),
    resolveModel(conn, 'PublicProfile', async () => (await import('../../db/models/publicProfile.model.js')).PublicProfile),
    resolveModel(conn, 'VerifiedProject', async () => (await import('../../db/models/verifiedProject.model.js')).VerifiedProject),
  ]);

  return [
    {
      collectionName: 'dsaproblems',
      entityType: 'dsa',
      indexName: 'devtrack_dsa',
      model: DsaProblem,
      queryFilter: {},
    },
    {
      collectionName: 'publicprofiles',
      entityType: 'profile',
      indexName: 'devtrack_profiles',
      model: PublicProfile,
      queryFilter: { published: true, visibility: 'public', isIndexable: true },
    },
    {
      collectionName: 'verifiedprojects',
      entityType: 'project',
      indexName: 'devtrack_projects',
      model: VerifiedProject,
      queryFilter: { 'verification.status': 'verified' },
    },
  ];
}

function resolvePositiveInt(value: number | undefined, envVar: string | undefined, fallback: number): number {
  if (typeof value === 'number' && Number.isFinite(value)) {
    const floored = Math.floor(value);
    if (floored >= 1) {
      return floored;
    }
  }
  const parsed = envVar ? Number(envVar) : NaN;
  if (Number.isFinite(parsed)) {
    const floored = Math.floor(parsed);
    if (floored >= 1) {
      return floored;
    }
  }
  return fallback;
}

/**
 * Hydrates a single MongoDB collection into the search provider, bounded by maxDocsPerCollection.
 */
export async function hydrateCollection(
  config: HydrationCollectionConfig,
  provider: ISearchProvider,
  options: { maxDocsPerCollection?: number; batchSize?: number; signal?: AbortSignal } = {}
): Promise<number> {
  if (options.signal?.aborted) {
    return 0;
  }

  const maxDocs = resolvePositiveInt(
    options.maxDocsPerCollection,
    process.env.SEARCH_HYDRATION_LIMIT,
    DEFAULT_HYDRATION_MAX_DOCS_PER_COLLECTION
  );
  const batchSize = resolvePositiveInt(options.batchSize, undefined, DEFAULT_HYDRATION_BATCH_SIZE);

  let query: any = config.model.find(config.queryFilter ?? {});
  if (typeof query?.sort === 'function') {
    query = query.sort({ updatedAt: -1 });
  }
  if (typeof query?.limit === 'function') {
    query = query.limit(maxDocs);
  }
  if (typeof query?.lean === 'function') {
    query = query.lean();
  }

  const sourceDocs = await query;
  if (options.signal?.aborted || !Array.isArray(sourceDocs) || sourceDocs.length === 0) {
    return 0;
  }

  const boundedDocs = sourceDocs.slice(0, maxDocs);
  const searchDocs: Array<{ id: string; doc: SearchDocument }> = [];
  for (const rawDoc of boundedDocs) {
    const mapped = mapDocumentToSearch(config.entityType, rawDoc);
    if (mapped) {
      searchDocs.push({ id: mapped.id, doc: mapped });
    }
  }

  let indexed = 0;
  for (let offset = 0; offset < searchDocs.length; offset += batchSize) {
    if (options.signal?.aborted) {
      return indexed;
    }
    const batch = searchDocs.slice(offset, offset + batchSize);
    await provider.indexDocuments(config.indexName, batch);
    indexed += batch.length;
  }

  return indexed;
}

/**
 * Performs a bounded startup hydration backfill across all searchable collections.
 */
export async function hydrateSearchIndex(
  options: SearchHydrationOptions = {}
): Promise<SearchHydrationResult> {
  if (options.signal?.aborted) {
    return { hydrated: 0, skipped: true, collections: {} };
  }

  const conn = options.connection ?? mongoose.connection;
  if (conn.readyState !== 1) {
    logger.warn('[search.hydration] Skipping search hydration because MongoDB is not connected', {
      readyState: conn.readyState,
    });
    return { hydrated: 0, skipped: true, collections: {} };
  }

  const provider = options.provider ?? getSearchClient();
  const collections = options.collections ?? (await getDefaultHydrationCollections(conn));
  const perCollectionCounts: Record<string, number> = {};
  let totalHydrated = 0;

  for (const config of collections) {
    if (options.signal?.aborted) {
      break;
    }
    const count = await hydrateCollection(config, provider, {
      maxDocsPerCollection: options.maxDocsPerCollection,
      batchSize: options.batchSize,
      signal: options.signal,
    });
    perCollectionCounts[config.collectionName] = count;
    totalHydrated += count;
  }

  if (options.signal?.aborted) {
    return {
      hydrated: totalHydrated,
      skipped: true,
      collections: perCollectionCounts,
    };
  }

  logger.info('[search.hydration] Startup search hydration complete', {
    event: 'search_hydration_complete',
    provider: provider.name,
    hydrated: totalHydrated,
    collections: perCollectionCounts,
  });

  return {
    hydrated: totalHydrated,
    skipped: false,
    collections: perCollectionCounts,
  };
}
