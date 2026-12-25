import { Types } from 'mongoose';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const findChainMock = {
  sort: vi.fn().mockReturnThis(),
  limit: vi.fn().mockReturnThis(),
  exec: vi.fn().mockResolvedValue([]),
};

vi.mock('../../../db/models/revisionCard.model.js', () => ({
  RevisionCard: {
    find: vi.fn(() => findChainMock),
    findOne: vi.fn(),
    findOneAndUpdate: vi.fn(),
    db: { readyState: 0 },
  },
}));

vi.mock('../../../modules/xp/processor.js', () => ({
  processXpEvent: vi.fn(),
}));

vi.mock('../../../shared/sse/index.js', () => ({
  eventBus: { publish: vi.fn() },
}));

vi.mock('../../../shared/events/outbox.js', () => ({
  writeOutboxEvent: vi.fn(),
  writeStandaloneOutboxEvent: vi.fn(),
}));

vi.mock('../../../shared/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { RevisionService } from '../../../modules/revision/revision.service.js';

describe('RevisionService validation (#1011)', () => {
  const validUserId = new Types.ObjectId().toString();
  const validCardId = new Types.ObjectId().toString();

  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejects malformed userId and invalid now Date in getDueCards with 400', async () => {
    await expect(RevisionService.getDueCards({ userId: 'bad-id' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(
      RevisionService.getDueCards({ userId: validUserId, now: new Date('invalid') }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });

  it('falls back to default limit 10 when limit is NaN in getDueCards', async () => {
    await RevisionService.getDueCards({ userId: validUserId, limit: Number.NaN });
    expect(findChainMock.limit).toHaveBeenCalledWith(10);
  });

  it('rejects malformed IDs, invalid now Date, and negative/non-integer reviewSeq in submitReview', async () => {
    await expect(
      RevisionService.submitReview({ userId: 'bad', cardId: validCardId, rating: 'easy', reviewSeq: 0 }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      RevisionService.submitReview({ userId: validUserId, cardId: 'bad', rating: 'easy', reviewSeq: 0 }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      RevisionService.submitReview({
        userId: validUserId,
        cardId: validCardId,
        rating: 'easy',
        reviewSeq: -1,
      }),
    ).rejects.toMatchObject({ statusCode: 400 });

    await expect(
      RevisionService.submitReview({
        userId: validUserId,
        cardId: validCardId,
        rating: 'easy',
        reviewSeq: 0,
        now: new Date('invalid'),
      }),
    ).rejects.toMatchObject({ statusCode: 400 });
  });
});
