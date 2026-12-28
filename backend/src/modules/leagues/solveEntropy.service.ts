// src/modules/leagues/solveEntropy.service.ts — detects last-minute XP dumps in a league week.
//
// Looks at when a user's XP was earned across the 7-day league week. If almost all of it lands in
// the final hours and the day-by-day spread is very uneven, the burst is damped for ranking and an
// audit entry is described. Steady daily learners get a small consistency bonus.
//
// Pure: no database or worker access. The rollover worker decides when to call it and what to do with the result.
import { weekRange } from './weeks.js';

const DAY_MS = 86_400_000;
const HOUR_MS = 3_600_000;

export interface SolveEntropyConfig {
  /** Window before rollover that counts as "last minute". */
  burstWindowMs: number;
  /** Burst XP share of the week above which a user is suspicious. */
  burstShareThreshold: number;
  /** Normalized entropy below which the week looks concentrated. */
  entropyThreshold: number;
  /** Burst XP is capped at this share of the damped weekly total. */
  burstCapShare: number;
  /** Multiplier for consistent daily learners. */
  consistencyBonus: number;
  /** Minimum active days (out of 7) for the consistency bonus. */
  consistencyMinDays: number;
  /** Minimum normalized entropy for the consistency bonus. */
  consistencyMinEntropy: number;
}

export const DEFAULT_SOLVE_ENTROPY_CONFIG: SolveEntropyConfig = {
  burstWindowMs: 2 * HOUR_MS,
  burstShareThreshold: 0.7,
  entropyThreshold: 0.25,
  burstCapShare: 0.25,
  consistencyBonus: 1.1,
  consistencyMinDays: 5,
  consistencyMinEntropy: 0.7,
};

export interface XpEvent {
  at: Date;
  xp: number;
}

export interface SolveEntropyResult {
  rawXp: number;
  /** XP used for ranking after damping and any bonus. */
  adjustedXp: number;
  dailyXp: number[];
  /** Normalized Shannon entropy of the 7 daily shares, 0 (one day) to 1 (even). */
  entropy: number;
  activeDays: number;
  burstXp: number;
  burstShare: number;
  verdict: 'sniping' | 'consistent' | 'normal';
  /** Present only for sniping: the shape the caller should write to ProfileAuditLog. */
  audit?: { reason: 'leaderboard_sniping_detected'; details: Record<string, number> };
}

/**
 * H = -sum(p_i log2 p_i) / log2(n), always within [0, 1].
 * Non-finite and negative values count as an empty bucket. Returns 0 when there is no XP
 * or only one bucket holds any (n counts every bucket, empty ones included).
 */
export function normalizedEntropy(values: number[]): number {
  const clean = values.map((v) => (Number.isFinite(v) && v > 0 ? v : 0));
  const positive = clean.filter((v) => v > 0);
  if (clean.length < 2 || positive.length < 2) return 0;
  // An even spread is exactly 1; the summed form can miss it by a rounding error.
  if (positive.length === clean.length && positive.every((v) => v === positive[0])) return 1;
  // Scale by the largest value first so the total cannot overflow to Infinity.
  const max = positive.reduce((a, b) => Math.max(a, b), 0);
  const scaled = positive.map((v) => v / max);
  const total = scaled.reduce((a, b) => a + b, 0);
  let h = 0;
  for (const v of scaled) {
    const p = v / total;
    if (p > 0) h -= p * Math.log2(p);
  }
  return Math.max(0, Math.min(1, h / Math.log2(clean.length)));
}

function toValidEventMs(value: unknown): number | null {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  if (typeof value === 'string' || typeof value === 'number') {
    const ms = new Date(value).getTime();
    return Number.isFinite(ms) ? ms : null;
  }
  return null;
}

function clampUnit(value: unknown, fallback: number, max = 1): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(0, value));
}

function normalizeConfig(raw?: Partial<SolveEntropyConfig>): SolveEntropyConfig {
  const d = DEFAULT_SOLVE_ENTROPY_CONFIG;
  const burstWindowMs =
    typeof raw?.burstWindowMs === 'number' && Number.isFinite(raw.burstWindowMs)
      ? Math.min(7 * DAY_MS, Math.max(0, raw.burstWindowMs))
      : d.burstWindowMs;
  const consistencyBonus =
    typeof raw?.consistencyBonus === 'number' && Number.isFinite(raw.consistencyBonus) && raw.consistencyBonus >= 1
      ? raw.consistencyBonus
      : d.consistencyBonus;
  const consistencyMinDays =
    typeof raw?.consistencyMinDays === 'number' && Number.isFinite(raw.consistencyMinDays)
      ? Math.min(7, Math.max(1, Math.trunc(raw.consistencyMinDays)))
      : d.consistencyMinDays;

  return {
    burstWindowMs,
    burstShareThreshold: clampUnit(raw?.burstShareThreshold, d.burstShareThreshold),
    entropyThreshold: clampUnit(raw?.entropyThreshold, d.entropyThreshold),
    burstCapShare: clampUnit(raw?.burstCapShare, d.burstCapShare, 0.999999),
    consistencyBonus,
    consistencyMinDays,
    consistencyMinEntropy: clampUnit(raw?.consistencyMinEntropy, d.consistencyMinEntropy),
  };
}

export function analyzeSolveEntropy(
  events: XpEvent[],
  weekKey: string,
  config: SolveEntropyConfig = DEFAULT_SOLVE_ENTROPY_CONFIG,
): SolveEntropyResult {
  const cfg = normalizeConfig(config);
  const { start, end } = weekRange(weekKey);
  const burstFrom = end.getTime() - cfg.burstWindowMs;
  const dailyXp = Array<number>(7).fill(0);
  let burstXp = 0;
  let rawXp = 0;

  for (const e of Array.isArray(events) ? events : []) {
    if (!e || typeof e !== 'object') continue;
    const t = toValidEventMs((e as { at?: unknown }).at);
    // Ignore junk, invalid timestamps, and anything outside the week this analysis is about.
    if (t === null || !Number.isFinite(e.xp) || e.xp <= 0 || !(t >= start.getTime() && t < end.getTime())) continue;
    dailyXp[Math.min(6, Math.floor((t - start.getTime()) / DAY_MS))] += e.xp;
    rawXp += e.xp;
    if (t >= burstFrom) burstXp += e.xp;
  }

  const entropy = normalizedEntropy(dailyXp);
  const activeDays = dailyXp.filter((x) => x > 0).length;
  const burstShare = rawXp > 0 ? burstXp / rawXp : 0;

  const base = { rawXp, dailyXp, entropy, activeDays, burstXp, burstShare };

  if (rawXp > 0 && burstShare > cfg.burstShareThreshold && entropy < cfg.entropyThreshold) {
    // Cap the burst so it is at most burstCapShare of the damped total: b <= share/(1-share) * rest.
    const rest = rawXp - burstXp;
    const allowedBurst = Math.min(burstXp, (cfg.burstCapShare / (1 - cfg.burstCapShare)) * rest);
    const adjustedXp = rest + allowedBurst;
    return {
      ...base,
      adjustedXp,
      verdict: 'sniping',
      audit: {
        reason: 'leaderboard_sniping_detected',
        details: { rawXp, adjustedXp, burstXp, burstShare: round(burstShare), entropy: round(entropy) },
      },
    };
  }

  if (activeDays >= cfg.consistencyMinDays && entropy >= cfg.consistencyMinEntropy) {
    return { ...base, adjustedXp: rawXp * cfg.consistencyBonus, verdict: 'consistent' };
  }

  return { ...base, adjustedXp: rawXp, verdict: 'normal' };
}

function round(n: number): number {
  return Math.round(n * 1000) / 1000;
}
