import { describe, it, expect, vi, beforeEach } from 'vitest';

vi.mock('../../../shared/logger', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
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

vi.mock('../../../modules/readiness/recommendation/IntelligentRecommendationEngine', () => ({
  IntelligentRecommendationEngine: { generateRecommendations: vi.fn() },
}));
vi.mock('../../../modules/readiness/momentum/ReadinessMomentumEngine', () => ({
  ReadinessMomentumEngine: { calculateMomentum: vi.fn() },
}));
vi.mock('../../../modules/readiness/progression/ProgressionStateEngine', () => ({
  ProgressionStateEngine: { evaluateProgression: vi.fn() },
}));
vi.mock('../../../modules/readiness/roadmap/DynamicRoadmapExperience', () => ({
  DynamicRoadmapExperience: {},
}));
vi.mock('../../../modules/readiness/provider/ProviderHealthRegistry', () => ({
  ProviderHealthRegistry: {
    getHealthSummary: vi.fn(),
    getAllProviderHealth: vi.fn(),
  },
}));

import { ReadinessContextBuilder } from '../../../modules/ai/context/ReadinessContextBuilder';
import { ReadinessDsa } from '../../../db/models/readinessDsa.model';
import { ReadinessSkills } from '../../../db/models/readinessSkills.model';
import { ReadinessProjects } from '../../../db/models/readinessProjects.model';
import { ReadinessRoadmap } from '../../../db/models/readinessRoadmap.model';
import { ReadinessBenchmarks } from '../../../db/models/readinessBenchmarks.model';
import { IntelligentRecommendationEngine } from '../../../modules/readiness/recommendation/IntelligentRecommendationEngine';
import { ReadinessMomentumEngine } from '../../../modules/readiness/momentum/ReadinessMomentumEngine';
import { ProgressionStateEngine } from '../../../modules/readiness/progression/ProgressionStateEngine';
import { ProviderHealthRegistry } from '../../../modules/readiness/provider/ProviderHealthRegistry';

const leanVal = (val: unknown) => ({ lean: vi.fn().mockResolvedValue(val) });

describe('ReadinessContextBuilder', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (ReadinessDsa.findOne as any).mockReturnValue(leanVal({ overallEngineeringDepth: 60 }));
    (ReadinessSkills.findOne as any).mockReturnValue(leanVal({ overallEngineeringDepth: 70 }));
    (ReadinessProjects.findOne as any).mockReturnValue(leanVal({
      engineeringMaturity: 80,
      infrastructureSophistication: 50,
    }));
    (ReadinessBenchmarks.findOne as any).mockReturnValue(leanVal(null));
    (ProgressionStateEngine as any).evaluateProgression.mockResolvedValue({
      currentState: 'Early Backend Foundation',
      stateProgress: 40,
      nextState: 'Production Engineering',
      requirementsMet: [],
      requirementsPending: [],
    });
    (IntelligentRecommendationEngine as any).generateRecommendations.mockResolvedValue({
      recommendations: [],
      totalCount: 0,
      criticalCount: 0,
    });
    (ReadinessMomentumEngine as any).calculateMomentum.mockResolvedValue({
      overallTrend: 'stable',
      dsaVelocityDelta: 0,
      projectDepthDelta: 0,
      streakConsistency: 0,
      decayRisk: 'low',
    });
    (ProviderHealthRegistry.getHealthSummary as any).mockReturnValue({
      overallStatus: 'healthy',
      healthyCount: 1,
      degradedCount: 0,
      unhealthyCount: 0,
    });
    (ProviderHealthRegistry.getAllProviderHealth as any).mockReturnValue([]);
  });

  it('uses .lean() on all queries and returns 0 roadmapProgress on empty 0/0 arrays', async () => {
    const dsaChain = leanVal({ overallEngineeringDepth: 60 });
    const skillsChain = leanVal({ overallEngineeringDepth: 70 });
    const projectsChain = leanVal({ engineeringMaturity: 80, infrastructureSophistication: 50 });
    const roadmapChain = leanVal({ verifiedNodes: [], missingDependencies: [] });
    const benchChain = leanVal(null);

    (ReadinessDsa.findOne as any).mockReturnValue(dsaChain);
    (ReadinessSkills.findOne as any).mockReturnValue(skillsChain);
    (ReadinessProjects.findOne as any).mockReturnValue(projectsChain);
    (ReadinessRoadmap.findOne as any).mockReturnValue(roadmapChain);
    (ReadinessBenchmarks.findOne as any).mockReturnValue(benchChain);

    const ctx = await ReadinessContextBuilder.buildContext({
      userId: 'user-1',
      contextType: 'general',
    });

    expect(dsaChain.lean).toHaveBeenCalledTimes(1);
    expect(skillsChain.lean).toHaveBeenCalledTimes(1);
    expect(projectsChain.lean).toHaveBeenCalledTimes(1);
    expect(roadmapChain.lean).toHaveBeenCalledTimes(1);
    expect(benchChain.lean).toHaveBeenCalledTimes(1);
    expect(ctx.readinessSummary.roadmapProgress).toBe(0);
    expect(Number.isNaN(ctx.readinessSummary.roadmapProgress)).toBe(false);
  });

  it('handles partial roadmap with confidenceScore and non-array nodes across all context builders', async () => {
    (ReadinessRoadmap.findOne as any).mockReturnValue(leanVal({
      confidenceScore: 75,
      verifiedNodes: undefined,
      missingDependencies: 'invalid-non-array',
    }));

    const ctx = await ReadinessContextBuilder.buildContext({
      userId: 'user-1',
      contextType: 'roadmap',
    });

    expect(ctx.readinessSummary.roadmapProgress).toBe(0);
    expect(ctx.roadmapGaps).toEqual([]);
    expect(ctx.verifiedSkillData.verifiedNodes).toEqual([]);
    expect(ctx.verifiedSkillData.missingDependencies).toEqual([]);
    const roadmapEvidence = ctx.evidenceChains.find((e) => e.component === 'Roadmap');
    expect(roadmapEvidence?.evidence).toEqual(['Verified nodes: 0', 'Missing dependencies: 0']);
  });
});
