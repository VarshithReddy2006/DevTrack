import type { Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const searchMock = vi.fn();

vi.mock('../../../shared/search/searchClient.js', () => ({
  getSearchClient: () => ({ search: searchMock }),
}));

vi.mock('../../../shared/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { fuseByReciprocalRank, searchHandler } from '../../../modules/search/search.controller.js';

function createRes() {
  const statusFn = vi.fn().mockReturnThis();
  const jsonFn = vi.fn().mockReturnThis();
  return {
    status: statusFn,
    json: jsonFn,
    statusFn,
    jsonFn,
  } as unknown as Response & { statusFn: ReturnType<typeof vi.fn>; jsonFn: ReturnType<typeof vi.fn> };
}

describe('search.controller (#1018)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('deduplicates hits by (type, id) and sums RRF scores across ranked lists', () => {
    const fused = fuseByReciprocalRank([
      [
        { id: '1', type: 'dsa', score: 0.9, document: { id: '1', type: 'dsa', title: 'Two Sum' } },
        { id: '2', type: 'dsa', score: 0.8, document: { id: '2', type: 'dsa', title: '3Sum' } },
      ],
      [
        { id: '3', type: 'project', score: 0.95, document: { id: '3', type: 'project', title: 'Top Project' } },
        { id: '2', type: 'dsa', score: 0.7, document: { id: '2', type: 'dsa', title: '3Sum' } },
      ],
    ]);

    expect(fused.map((h) => `${h.type}:${h.id}`)).toEqual(['dsa:2', 'dsa:1', 'project:3']);
  });

  it('returns 503 SERVICE_UNAVAILABLE when single-index search fails', async () => {
    searchMock.mockRejectedValueOnce(new Error('search backend down'));
    const req = { query: { q: 'graphs', type: 'dsa', page: '1', limit: '10' } } as unknown as Request;
    const res = createRes();

    await searchHandler(req, res);

    expect(res.statusFn).toHaveBeenCalledWith(503);
    expect(res.jsonFn).toHaveBeenCalledWith(
      expect.objectContaining({
        success: false,
        code: 'SERVICE_UNAVAILABLE',
      }),
    );
  });

  it('keeps pagination counts and hasNextPage consistent with deduplicated RRF hits on the final page', async () => {
    searchMock
      .mockResolvedValueOnce({
        hits: [
          { id: '1', type: 'dsa', score: 0.9, document: { id: '1', type: 'dsa', title: 'Two Sum' } },
          { id: '2', type: 'dsa', score: 0.8, document: { id: '2', type: 'dsa', title: '3Sum' } },
        ],
        totalHits: 2,
      })
      .mockResolvedValueOnce({
        hits: [
          { id: '3', type: 'project', score: 0.95, document: { id: '3', type: 'project', title: 'Top Project' } },
          { id: '2', type: 'dsa', score: 0.7, document: { id: '2', type: 'dsa', title: '3Sum' } },
        ],
        totalHits: 2,
      })
      .mockResolvedValueOnce({ hits: [], totalHits: 0 });

    const req = { query: { q: 'sum', type: 'all', page: '2', limit: '2' } } as unknown as Request;
    const res = createRes();

    await searchHandler(req, res);

    expect(res.statusFn).toHaveBeenCalledWith(200);
    const payload = res.jsonFn.mock.calls[0][0].data;
    expect(payload.totalHits).toBe(3);
    expect(payload.totalPages).toBe(2);
    expect(payload.hits).toHaveLength(1);
    expect(payload.pagination).toEqual({
      page: 2,
      pageSize: 2,
      totalItems: 3,
      totalPages: 2,
      hasNextPage: false,
      hasPrevPage: true,
    });
  });
});
