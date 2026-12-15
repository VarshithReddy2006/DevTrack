import { z } from 'zod';
import type { BulletSource } from '@devtrack/ats-core';
import { ConnectedPlatform } from '../../../db/models/connectedPlatform.model.js';
import { cacheManager } from '../../../shared/cache/cacheManager.js';
import { githubJson } from '../../readiness/verification/githubVerifier.service.js';

const githubHandle = /^[a-z\d](?:[a-z\d-]{0,38})$/i;
const pullUrl = /^https:\/\/github\.com\/([a-z\d-]{1,39}\/[a-z\d_.-]{1,100})\/pull\/([1-9]\d*)$/i;
const searchResult = z.object({ items: z.array(z.unknown()), incomplete_results: z.boolean(), total_count: z.number() });
const itemSchema = z.object({
  title: z.string(), html_url: z.string(), user: z.object({ login: z.string() }),
  pull_request: z.object({ merged_at: z.string().datetime({ offset: true }) }),
});
const limit = 30;

export async function searchMergedContributions(handle: string, load = githubJson) {
  const cutoff = new Date(Date.now() - 365 * 86_400_000).toISOString().slice(0, 10);
  const query = new URLSearchParams({ q: `is:pr is:merged is:public author:${handle} merged:>=${cutoff}`, sort: 'updated', order: 'desc', per_page: String(limit) });
  const response = searchResult.parse(await load(`/search/issues?${query}`));
  const sources = new Map<string, Extract<BulletSource, { kind: 'pull_request' }>>();
  for (const raw of response.items.slice(0, limit)) {
    const item = itemSchema.safeParse(raw);
    if (!item.success || item.data.user.login.toLowerCase() !== handle.toLowerCase()) continue;
    const match = pullUrl.exec(item.data.html_url);
    if (!match || /\/\.{1,2}$/.test(match[1])) continue;
    const number = Number(match[2]);
    const title = item.data.title.replace(/\s+/g, ' ').trim().slice(0, 300);
    if (title && Number.isSafeInteger(number)) sources.set(`${match[1].toLowerCase()}#${number}`, { kind: 'pull_request', repository: match[1], number, title });
  }
  return { sources: [...sources.values()], partial: response.incomplete_results || response.total_count > limit };
}

export async function listGitHubContributions(userId: string) {
  const platform = await ConnectedPlatform.findOne({ userId, platformName: 'github', isConnected: true }).select('username').lean();
  const handle = platform?.username?.trim().toLowerCase();
  if (!handle || !githubHandle.test(handle)) return { handle: null, sources: [], partial: false };
  const result = await cacheManager.getOrSet(`cache:public-github-contributions:${handle}`, () => searchMergedContributions(handle), 300);
  return { handle, ...result };
}
