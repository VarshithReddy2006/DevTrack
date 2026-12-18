import { z } from 'zod';

export const CP31_RATINGS = [
  800, 900, 1000, 1100, 1200, 1300, 1400, 1500, 1600, 1700, 1800, 1900,
] as const;

export type Cp31Rating = (typeof CP31_RATINGS)[number];

export const CP31_GROUP_SIZE = 31;

export type Cp31CatalogMode = 'sample' | 'approved';

export const Cp31CatalogProblemSchema = z.object({
  order: z.number().int().min(1).max(CP31_GROUP_SIZE),
  contestId: z.number().int().positive(),
  index: z.string().regex(/^[A-Za-z][A-Za-z0-9]*$/),
  problemKey: z.string().regex(/^codeforces:\d+-[a-z]\d*$/).optional(),
  title: z.string().min(1),
  url: z.string().url().optional(),
  verifiedOfficialCp31: z.boolean().optional(),
});

export const Cp31CatalogGroupSchema = z.object({
  rating: z.number().int().refine(
    (val): val is Cp31Rating => (CP31_RATINGS as readonly number[]).includes(val),
    'Invalid CP-31 rating group'
  ),
  problems: z.array(Cp31CatalogProblemSchema).length(CP31_GROUP_SIZE),
});

export const Cp31CatalogSchema = z.object({
  catalogMode: z.enum(['sample', 'approved']),
  version: z.string().min(1),
  groups: z.array(Cp31CatalogGroupSchema).length(CP31_RATINGS.length),
});

export type Cp31CatalogProblem = {
  order: number;
  contestId: number;
  index: string;
  problemKey: string;
  title: string;
  url: string;
  verifiedOfficialCp31: boolean;
};

export type Cp31CatalogGroup = {
  rating: Cp31Rating;
  problems: Cp31CatalogProblem[];
};

export type Cp31Catalog = {
  catalogMode: Cp31CatalogMode;
  version: string;
  groups: Cp31CatalogGroup[];
};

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
  nextSyncAt: string | null;
  syncIntervalHours: number;
  historyBackfillStatus: Cp31HistoryBackfillStatus;
  syncError: string | null;
  indexedSolvedCount: number;
  reportedSolvedCount: number | null;
}

export interface Cp31LearnerProblemRow {
  order: number;
  contestId: number;
  index: string;
  problemKey: string;
  title: string;
  url: string;
  submitted: boolean;
  solved: boolean;
}

export type Cp31VerdictStatus = 'accepted' | 'pending' | 'attempted' | 'none';

export interface Cp31ProblemSyncResponse {
  submitted: boolean;
  solved: boolean;
  verdictStatus: Cp31VerdictStatus;
}

export interface Cp31LearnerGroup {
  rating: Cp31Rating;
  solvedCount: number | null;
  totalCount: number;
  problems: Cp31LearnerProblemRow[];
}

export interface Cp31Attribution {
  creator: string;
  organization: string;
  partnerName: string;
  isAffiliated: boolean;
  affiliationStatement: string;
  officialSheetUrl: string;
  announcementUrl: string;
}

export interface Cp31SheetResponse {
  catalogMode: Cp31CatalogMode;
  catalogVersion: string;
  attribution: Cp31Attribution;
  tlePrimeAffiliate: {
    url: string;
    label: string;
    disclosure: string;
  } | null;
  syncState: Cp31SyncState;
  totalSolved: number | null;
  totalProblems: number;
  groups: Cp31LearnerGroup[];
}
