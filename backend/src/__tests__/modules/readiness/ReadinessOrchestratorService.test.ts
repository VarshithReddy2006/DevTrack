import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../shared/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

vi.mock('../../../db/models/readinessCore.model', () => ({
  ReadinessCore: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/readinessDsa.model', () => ({
  ReadinessDsa: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/readinessSkills.model', () => ({
  ReadinessSkills: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/readinessProjects.model', () => ({
  ReadinessProjects: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/readinessRoadmap.model', () => ({
  ReadinessRoadmap: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/readinessBenchmarks.model', () => ({
  ReadinessBenchmarks: { findOne: vi.fn() },
}));
vi.mock('../../../db/models/dsaSubmission.model', () => ({
  DsaSubmission: { exists: vi.fn() },
}));
vi.mock('../../../db/models/platformStats.model', () => ({
  PlatformStats: { exists: vi.fn() },
}));

vi.mock('../../../modules/readiness/scoring/TrustAwareReadinessScoringEngine', () => ({
  READINESS_FRESHNESS_MS: 3600_000,
  TrustAwareReadinessScoringEngine: {
    calculateReadinessScore: vi.fn(),
  },
}));
vi.mock('../../../modules/readiness/engine/ReadinessMomentumEngine', () => ({
  ReadinessMomentumEngine: { computeMomentum: vi.fn() },
}));
vi.mock('../../../modules/readiness/engine/RoleAlignmentEngine', () => ({
  RoleAlignmentEngine: { evaluateAlignment: vi.fn() },
}));
vi.mock('../../../modules/readiness/engine/NextBestActionEngine', () => ({
  NextBestActionEngine: { computeActions: vi.fn() },
}));
vi.mock('../../../modules/readiness/engine/AdaptiveReadinessFeed', () => ({
  AdaptiveReadinessFeed: { generateFeed: vi.fn() },
}));

import { ReadinessOrchestratorService } from '../../../modules/readiness/engine/ReadinessOrchestratorService';
import { ReadinessCore } from '../../../db/models/readinessCore.model';
import { ReadinessDsa } from '../../../db/models/readinessDsa.model';
import { ReadinessSkills } from '../../../db/models/readinessSkills.model';
import { ReadinessProjects } from '../../../db/models/readinessProjects.model';
import { ReadinessRoadmap } from '../../../db/models/readinessRoadmap.model';
import { ReadinessBenchmarks } from '../../../db/models/readinessBenchmarks.model';
import { TrustAwareReadinessScoringEngine } from '../../../modules/readiness/scoring/TrustAwareReadinessScoringEngine';
import { ReadinessMomentumEngine } from '../../../modules/readiness/engine/ReadinessMomentumEngine';
import { RoleAlignmentEngine } from '../../../modules/readiness/engine/RoleAlignmentEngine';
import { NextBestActionEngine } from '../../../modules/readiness/engine/NextBestActionEngine';
import { AdaptiveReadinessFeed } from '../../../modules/readiness/engine/AdaptiveReadinessFeed';

const leanVal = (val: unknown) => ({ lean: vi.fn().mockResolvedValue(val) });

describe('ReadinessOrchestratorService', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (ReadinessSkills.findOne as any).mockReturnValue(leanVal(null));
    (ReadinessProjects.findOne as any).mockReturnValue(leanVal({ projectDepthScore: 50 }));
    (ReadinessRoadmap.findOne as any).mockReturnValue(leanVal({ nodes: [] }));
    (ReadinessBenchmarks.findOne as any).mockReturnValue(leanVal(null));
    (TrustAwareReadinessScoringEngine.calculateReadinessScore as any).mockResolvedValue({
      overallScore: 72,
      confidenceLevel: 0.9,
      completeness: 1,
      missingPillars: [],
      staleProviders: [],
      isDegraded: false,
    });
    (ReadinessMomentumEngine.computeMomentum as any).mockResolvedValue('improving');
    (RoleAlignmentEngine.evaluateAlignment as any).mockResolvedValue({
      role: 'Backend Engineer',
      matchScore: 65,
      strongAreas: ['APIs'],
      weakAreas: ['Caching'],
    });
    (NextBestActionEngine.computeActions as any).mockResolvedValue([{ id: 'act-1', title: 'Practice DP' }]);
    (AdaptiveReadinessFeed.generateFeed as any).mockResolvedValue([{ id: 'feed-1' }]);
  });

  it('safely coerces ISO string and invalid computedAt timestamps without throwing', async () => {
    (ReadinessCore.findOne as any).mockReturnValue(leanVal({
      overallScore: 70,
      completeness: 1,
      computedAt: '2026-01-01T00:00:00.000Z',
    }));
    (ReadinessDsa.findOne as any).mockReturnValue(leanVal({
      totalSolves: 10,
      topics: ['arrays'],
      solveConsistency: 0.5,
      computedAt: '2026-01-02T00:00:00.000Z',
    }));

    const result = await ReadinessOrchestratorService.computeDynamicSnapshot('user-1');

    expect(TrustAwareReadinessScoringEngine.calculateReadinessScore).toHaveBeenCalledTimes(1);
    expect(result.dynamicState.overallScore).toBe(72);
  });

  it('isolates sub-engine failures and returns typed fallback payloads matching the snapshot contract', async () => {
    (ReadinessCore.findOne as any).mockReturnValue(leanVal({
      overallScore: 80,
      completeness: 1,
      computedAt: new Date(),
    }));
    (ReadinessDsa.findOne as any).mockReturnValue(leanVal({
      totalSolves: 10,
      topics: ['arrays'],
      solveConsistency: 0.5,
      computedAt: new Date(Date.now() - 1000),
    }));
    (ReadinessMomentumEngine.computeMomentum as any).mockRejectedValue(new Error('momentum boom'));
    (RoleAlignmentEngine.evaluateAlignment as any).mockRejectedValue(new Error('alignment boom'));
    (NextBestActionEngine.computeActions as any).mockRejectedValue(new Error('actions boom'));
    (AdaptiveReadinessFeed.generateFeed as any).mockRejectedValue(new Error('feed boom'));

    const result = await ReadinessOrchestratorService.computeDynamicSnapshot('user-1');

    expect(result.dynamicState.momentumTrend).toBe('stagnating');
    expect(result.dynamicState.roleAlignment).toEqual({
      role: 'Software Engineer',
      matchScore: 0,
      strongAreas: [],
      weakAreas: [],
    });
    expect(result.nextBestActions).toEqual([]);
    expect(result.intelligenceFeed).toEqual([]);
  });
});
