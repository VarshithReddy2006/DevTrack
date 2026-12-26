export const CP31_PARTNER = {
  sheetName: 'CP-31 Practice Sheet',
  organization: 'TLE Eliminators',
  creator: 'Priyansh Agarwal',
  homeUrl: 'https://www.tle-eliminators.com/r/VARSHITH1807',
  officialSheetUrl: 'https://www.tle-eliminators.com/cp-sheet/r/VARSHITH1807',
  contestTrackerUrl: 'https://www.tle-eliminators.com/contest-tracker/r/VARSHITH1807',
  digestUrl: 'https://www.tle-eliminators.com/cp-digest/r/VARSHITH1807',
  coursesUrl: 'https://www.tle-eliminators.com/courses/r/VARSHITH1807',
  announcementUrl: 'https://codeforces.com/blog/entry/139079',
  previewBadge: 'Preview · Sample Data',
  affiliationBadge: 'CP-31 by TLE Eliminators',
  affiliationStatement: 'Curated by Priyansh Agarwal and TLE Eliminators.',
  defaultDisclosure: 'Affiliate links: DevTrack may earn a commission on qualifying purchases through these links.',
} as const;

export function getPublicCp31AffiliateUrl(): string | null {
  const raw = (import.meta.env.VITE_TLE_AFFILIATE_URL as string | undefined)?.trim() ?? '';
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : null;
  } catch {
    return null;
  }
}

export const CP31_RANK_BANDS = [
  { id: 'newbie', label: 'Newbie', ratings: [800, 900, 1000, 1100] as const },
  { id: 'pupil', label: 'Pupil', ratings: [1200, 1300] as const },
  { id: 'specialist', label: 'Specialist', ratings: [1400, 1500] as const },
  { id: 'expert', label: 'Expert', ratings: [1600, 1700, 1800, 1900] as const },
] as const;
