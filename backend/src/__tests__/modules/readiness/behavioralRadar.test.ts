import { Types } from 'mongoose';
import { beforeAll, describe, expect, it } from 'vitest';
import { UserConceptProgress } from '../../../db/models/userConceptProgress.model.js';
import { CS_CONCEPTS_CATALOG } from '../../../modules/readiness/concepts/csConceptsCatalog.js';
import { getPlacementRadar } from '../../../modules/readiness/placementRadar.service.js';
import {
  calculatePlacementRadar,
  type RadarInput,
} from '../../../modules/readiness/placementRadar.calculation.js';

const baseInput: RadarInput = {
  topics: [],
  architecture: null,
  contestRatings: [],
  revision: { reviews: 0, lapses: 0 },
  solveConsistency: null,
};

describe('Behavioral Module & Core CS Isolation on Placement Radar', () => {
  beforeAll(async () => {
    await UserConceptProgress.init();
  });

  it('scores the 5th behavioral radar axis from behavioralConcept only when mastered > 0 and fresh', () => {
    const now = new Date('2026-11-28T12:00:00.000Z');

    const empty = calculatePlacementRadar(
      {
        ...baseInput,
        behavioralConcept: {
          mastered: 0,
          total: 3,
          lastUpdatedAt: now,
          masteredTitles: [],
        },
      },
      now
    );
    expect(empty.axes.find((a) => a.key === 'behavioral')?.score).toBeNull();

    const partial = calculatePlacementRadar(
      {
        ...baseInput,
        behavioralConcept: {
          mastered: 2,
          total: 3,
          lastUpdatedAt: now,
          masteredTitles: ['STAR Storytelling Framework', 'Incident Postmortems'],
        },
      },
      now
    );
    const behAxis = partial.axes.find((a) => a.key === 'behavioral');
    expect(behAxis?.score).toBe(67);
    expect(behAxis?.evidence[0]).toContain('Behavioral & STAR: 2/3 modules mastered');

    const future = calculatePlacementRadar(
      {
        ...baseInput,
        behavioralConcept: {
          mastered: 3,
          total: 3,
          lastUpdatedAt: new Date('2026-11-29T00:00:00.000Z'),
          masteredTitles: ['All'],
        },
      },
      now
    );
    expect(future.axes.find((a) => a.key === 'behavioral')?.score).toBeNull();
  });

  it('populates behavioral radar score from UserConceptProgress without altering coreCs', async () => {
    const userId = new Types.ObjectId().toHexString();
    const behTopics = CS_CONCEPTS_CATALOG.filter(
      (c) => Boolean(c.isBehavioral || c.subTrack === 'behavioral')
    );
    expect(behTopics).toHaveLength(3);

    await UserConceptProgress.insertMany(
      behTopics.map((topic) => ({
        userId: new Types.ObjectId(userId),
        domain: 'cs-concepts',
        conceptId: topic.id,
        completed: true,
        confidence: 'got_it',
      }))
    );

    const radar = await getPlacementRadar(userId);
    expect(radar.axes.find((a) => a.key === 'behavioral')?.score).toBe(100);
    expect(radar.axes.find((a) => a.key === 'coreCs')?.score).toBeNull();
  });
});
