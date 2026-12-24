// src/shared/search/searchClient.ts
// Central search client factory using bounded InMemorySearchProvider hydrated from MongoDB (zero Redis dependency).

import { logger } from '../logger.js';
import type { ISearchProvider } from './searchClient.types.js';
import { InMemorySearchProvider } from './providers/inMemorySearchProvider.js';

let _activeProvider: ISearchProvider | null = null;

export function getSearchClient(): ISearchProvider {
  if (_activeProvider) return _activeProvider;
  _activeProvider = new InMemorySearchProvider();
  logger.info('[search] Initialized In-Memory search provider (hydrated from MongoDB)', {
    event: 'search_provider_initialized',
    provider: 'in-memory',
  });
  return _activeProvider;
}

export function setSearchClient(provider: ISearchProvider | null): void {
  _activeProvider = provider;
}

export function resetSearchClient(): void {
  _activeProvider = null;
}
