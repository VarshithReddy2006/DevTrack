export type Cp31Rating =
  | 800
  | 900
  | 1000
  | 1100
  | 1200
  | 1300
  | 1400
  | 1500
  | 1600
  | 1700
  | 1800
  | 1900;

export type Cp31CatalogMode = 'sample' | 'approved';

export type Cp31SyncStatus =
  | 'unlinked'
  | 'first_sync_pending'
  | 'sync_error'
  | 'incomplete_history'
  | 'ready';

export interface Cp31SyncState {
  status: Cp31SyncStatus;
  progressAvailable: boolean;
  handle: string | null;
  lastSyncedAt: string | null;
  syncError: string | null;
  indexedSolvedCount: number;
  reportedSolvedCount: number | null;
}

export interface Cp31ProblemRow {
  order: number;
  contestId: number;
  index: string;
  problemKey: string;
  title: string;
  url: string;
  submitted?: boolean;
  solved: boolean;
}

export interface Cp31ProblemSyncResponse {
  submitted: boolean;
}

export interface Cp31Group {
  rating: Cp31Rating;
  solvedCount: number | null;
  totalCount: number;
  problems: Cp31ProblemRow[];
}

export interface Cp31SheetResponse {
  catalogMode: Cp31CatalogMode;
  catalogVersion: string;
  attribution: {
    creator: string;
    organization: string;
    officialSheetUrl: string;
    announcementUrl: string;
  };
  tlePrimeAffiliate: {
    url: string;
    disclosure: string;
  } | null;
  syncState: Cp31SyncState;
  totalSolved: number | null;
  totalProblems: number;
  groups: Cp31Group[];
}
