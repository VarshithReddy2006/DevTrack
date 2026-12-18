export const CP31_PARTNER = {
  sheetName: 'CP-31 Practice Sheet',
  organization: 'TLE Eliminators',
  creator: 'Priyansh Agarwal',
  officialSheetUrl: 'https://www.tle-eliminators.com/cp-sheet',
  announcementUrl: 'https://codeforces.com/blog/entry/139079',
  affiliationBadge: 'Official Affiliate · CP-31 by TLE Eliminators',
  affiliationStatement:
    'DevTrack is officially affiliated with CP-31 by TLE Eliminators (curated by Priyansh Agarwal).',
  defaultDisclosure:
    'Affiliate partner disclosure: DevTrack is affiliated with TLE Eliminators (CP-31) and may earn a commission on partner enrollments. The CP-31 sheet and Codeforces problem links remain direct and free.',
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
