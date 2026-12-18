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

export type Cp31HistoryBackfillStatus = 'idle' | 'complete' | 'partial';

export interface Cp31SyncState {
  status: Cp31SyncStatus;
  progressAvailable: boolean;
  handle: string | null;
  lastSyncedAt: string | null;
  nextSyncAt?: string | null;
  syncIntervalHours?: number;
  historyBackfillStatus?: Cp31HistoryBackfillStatus;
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

export type Cp31VerdictStatus = 'accepted' | 'pending' | 'attempted' | 'none';

export interface Cp31ProblemSyncResponse {
  submitted: boolean;
  solved?: boolean;
  verdictStatus?: Cp31VerdictStatus;
}

export interface Cp31Group {
  rating: Cp31Rating;
  solvedCount: number | null;
  totalCount: number;
  problems: Cp31ProblemRow[];
}

export interface Cp31Attribution {
  creator: string;
  organization: string;
  partnerName?: string;
  isAffiliated?: boolean;
  affiliationStatement?: string;
  officialSheetUrl: string;
  announcementUrl: string;
}

export interface Cp31SheetResponse {
  catalogMode: Cp31CatalogMode;
  catalogVersion: string;
  attribution: Cp31Attribution;
  tlePrimeAffiliate: {
    url: string;
    label?: string;
    disclosure: string;
  } | null;
  syncState: Cp31SyncState;
  totalSolved: number | null;
  totalProblems: number;
  groups: Cp31Group[];
}
