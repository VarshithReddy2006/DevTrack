// src/shared/search/index.ts
// Barrel export for the search module contracts, providers, and client factory.

export * from './searchClient.types.js';
export * from './documentMappers.js';
export * from './searchResumeToken.js';
export * from './searchLeaderLock.js';
export { InMemorySearchProvider, levenshteinDistance, searchDocuments } from './providers/inMemorySearchProvider.js';
export {
  RedisSearchProvider,
  DEFAULT_REDIS_SEARCH_KEY_PREFIX,
  DEFAULT_REDIS_SEARCH_COMMAND_TIMEOUT_MS,
  INDEX_DOCUMENTS_LUA_SCRIPT,
  DELETE_DOCUMENTS_LUA_SCRIPT,
  type RedisSearchProviderOptions,
} from './providers/redisSearchProvider.js';
export {
  hydrateSearchIndex,
  hydrateCollection,
  getDefaultHydrationCollections,
  DEFAULT_HYDRATION_MAX_DOCS_PER_COLLECTION,
  DEFAULT_HYDRATION_BATCH_SIZE,
  type HydrationCollectionConfig,
  type SearchHydrationOptions,
  type SearchHydrationResult,
} from './searchHydration.js';
export { getSearchClient, setSearchClient, resetSearchClient } from './searchClient.js';
