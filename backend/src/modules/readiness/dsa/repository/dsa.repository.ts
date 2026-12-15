import { isObjectIdOrHexString, Types } from 'mongoose';
import { CareerIntent } from '../../../../db/models/careerIntent.model.js';
import { ConnectedPlatform } from '../../../../db/models/connectedPlatform.model.js';
import { DsaProblem } from '../../../../db/models/dsaProblem.model.js';
import { DSAProfile, IDSAProfile } from '../../../../db/models/dsaProfile.model.js';
import { DsaSubmission } from '../../../../db/models/dsaSubmission.model.js';
import { PlatformStats } from '../../../../db/models/platformStats.model.js';
import { UserProfile } from '../../../../db/models/userProfile.model.js';
import { dsaProblemIdentity } from '../../../dsa/dsa-problem-identity.js';
import { reconcileUserDsaSummary } from '../../../dsa/dsa-reconciliation.js';
import { Platform, TopicBreakdown, TopicDifficultyBreakdown, TopicDifficultyBreakdownMap } from '../types/dsa.types';

const DAY_MS = 24 * 60 * 60 * 1000;
const WINDOW_DAYS = 14;

const TOPIC_SYNONYMS: Record<string, keyof TopicBreakdown> = {
  array: 'arrays',
  arrays: 'arrays',
  'two pointers': 'arrays',
  'two-pointers': 'arrays',
  'sliding window': 'arrays',
  'sliding-window': 'arrays',
  'prefix sum': 'arrays',
  'prefix-sum': 'arrays',
  matrix: 'arrays',
  hash: 'hashing',
  hashing: 'hashing',
  'hash table': 'hashing',
  'hash-table': 'hashing',
  'hash function': 'hashing',
  'hash-function': 'hashing',
  string: 'strings',
  strings: 'strings',
  'string matching': 'strings',
  'linked list': 'linkedList',
  'linked-list': 'linkedList',
  linkedlist: 'linkedList',
  stack: 'stack',
  'monotonic stack': 'stack',
  'monotonic-stack': 'stack',
  queue: 'queue',
  'monotonic queue': 'queue',
  'monotonic-queue': 'queue',
  tree: 'trees',
  trees: 'trees',
  'binary tree': 'trees',
  'binary-tree': 'trees',
  'binary search tree': 'trees',
  'binary-search-tree': 'trees',
  trie: 'trees',
  'segment tree': 'trees',
  graph: 'graphs',
  graphs: 'graphs',
  dfs: 'graphs',
  bfs: 'graphs',
  'dfs and similar': 'graphs',
  'depth-first search': 'graphs',
  'depth-first-search': 'graphs',
  'breadth-first search': 'graphs',
  'breadth-first-search': 'graphs',
  'shortest path': 'graphs',
  'shortest-path': 'graphs',
  'shortest paths': 'graphs',
  'union find': 'graphs',
  'union-find': 'graphs',
  dsu: 'graphs',
  'topological sort': 'graphs',
  'topological-sort': 'graphs',
  heap: 'heaps',
  heaps: 'heaps',
  'heap (priority queue)': 'heaps',
  'heap-priority-queue': 'heaps',
  'priority queue': 'heaps',
  recursion: 'recursion',
  'divide and conquer': 'recursion',
  'divide-and-conquer': 'recursion',
  backtracking: 'backtracking',
  dp: 'dp',
  'dynamic programming': 'dp',
  'dynamic-programming': 'dp',
  memoization: 'dp',
  greedy: 'greedy',
  'binary search': 'binarySearch',
  'binary-search': 'binarySearch',
  binarysearch: 'binarySearch',
};

function createEmptyTopicBreakdown(): TopicBreakdown {
  return {
    arrays: 0,
    hashing: 0,
    strings: 0,
    linkedList: 0,
    stack: 0,
    queue: 0,
    trees: 0,
    graphs: 0,
    heaps: 0,
    recursion: 0,
    backtracking: 0,
    dp: 0,
    greedy: 0,
    binarySearch: 0,
  };
}

export function mapTagToTopicKey(tag: string): keyof TopicBreakdown | null {
  const normalized = tag.trim().toLowerCase().replace(/_/g, ' ');
  return TOPIC_SYNONYMS[normalized] ?? TOPIC_SYNONYMS[normalized.replace(/-/g, ' ')] ?? null;
}

function computeStreaksFromDateKeys(dateKeys: Set<string>, now = new Date()): {
  currentStreak: number;
  longestStreak: number;
  lastSolvedDate: Date | null;
} {
  if (dateKeys.size === 0) {
    return { currentStreak: 0, longestStreak: 0, lastSolvedDate: null };
  }
  const sortedKeys = Array.from(dateKeys).sort();
  const lastSolvedDate = new Date(`${sortedKeys[sortedKeys.length - 1]}T00:00:00.000Z`);

  let longestStreak = 0;
  let run = 0;
  let prevDayMs: number | null = null;
  for (const key of sortedKeys) {
    const dayMs = Date.parse(`${key}T00:00:00.000Z`);
    if (prevDayMs !== null && dayMs - prevDayMs === DAY_MS) {
      run += 1;
    } else {
      run = 1;
    }
    if (run > longestStreak) longestStreak = run;
    prevDayMs = dayMs;
  }

  const todayKey = now.toISOString().split('T')[0];
  const yesterdayKey = new Date(now.getTime() - DAY_MS).toISOString().split('T')[0];
  let currentStreak = 0;
  let cursorMs: number | null = dateKeys.has(todayKey)
    ? Date.parse(`${todayKey}T00:00:00.000Z`)
    : dateKeys.has(yesterdayKey)
      ? Date.parse(`${yesterdayKey}T00:00:00.000Z`)
      : null;

  while (cursorMs !== null) {
    const key = new Date(cursorMs).toISOString().split('T')[0];
    if (!dateKeys.has(key)) break;
    currentStreak += 1;
    cursorMs -= DAY_MS;
  }

  return { currentStreak, longestStreak, lastSolvedDate };
}

interface DSAHistory {
  recentActivity: number[];
  hardGrowthTrend: number;
}

export interface IDSARepository {
  findByUserId(userId: string, platform?: Platform): Promise<any[]>;
  findByUserIdAndPlatform(userId: string, platform: Platform): Promise<any | null>;
  create(data: Partial<IDSAProfile>): Promise<IDSAProfile>;
  update(userId: string, platform: Platform, data: Partial<IDSAProfile>): Promise<any | null>;
  delete(userId: string, platform: Platform): Promise<boolean>;
  aggregateByUserId(userId: string): Promise<AggregatedDSAData>;
  getSolveHistory(userId: string, now?: Date): Promise<DSAHistory>;
  getTargetRole(userId: string): Promise<string | undefined>;
}

export interface AggregatedDSAData {
  totalSolved: number;
  unknownSolved?: number;
  identifiedSolved?: number;
  solvedProblemKeys?: string[];
  pendingSources?: number;
  staleSources?: number;
  failedSources?: number;
  topicExamples?: Record<string, Array<{ title: string; url: string }>>;
  easySolved: number;
  mediumSolved: number;
  hardSolved: number;
  currentStreak: number;
  longestStreak: number;
  lastSolvedDate: Date | null;
  topicBreakdown: TopicBreakdown;
  topicDifficultyBreakdown?: TopicDifficultyBreakdownMap;
  isVerified: boolean;
  lastSyncedAt: Date | null;
  platforms: Platform[];
  platformBreakdown?: Array<{ platform: string; solved: number }>;
  codeforcesRatingBands?: { '800-1100': number; '1200-1400': number; '1500-1700': number; '1800+': number; unrated: number };
}

export class DSARepository implements IDSARepository {
  async getSolveHistory(userId: string, now = new Date()): Promise<DSAHistory> {
    const recentActivity = new Array<number>(2 * WINDOW_DAYS).fill(0);
    if (!isObjectIdOrHexString(userId)) return { recentActivity, hardGrowthTrend: 0 };

    const owner = new Types.ObjectId(userId);
    const start = new Date(now.getTime() - recentActivity.length * DAY_MS);
    const days = await DsaSubmission.aggregate<{ _id: number; solves: number; hard: number }>([
      { $match: { userId: owner, status: 'accepted', submittedAt: { $gte: start, $lt: now } } },
      // Count each problem once, on its first accepted submission in the comparison period.
      { $group: { _id: '$problemId', solvedAt: { $min: '$submittedAt' } } },
      {
        $lookup: {
          from: DsaProblem.collection.name,
          localField: '_id',
          foreignField: '_id',
          pipeline: [{ $match: { userId: owner, difficulty: 'hard', difficultyKnown: { $ne: false } } }],
          as: 'hardProblem',
        },
      },
      {
        $group: {
          _id: { $floor: { $divide: [{ $subtract: ['$solvedAt', start] }, DAY_MS] } },
          solves: { $sum: 1 },
          hard: { $sum: { $size: '$hardProblem' } },
        },
      },
    ]);

    let previousHard = 0;
    let recentHard = 0;
    for (const { _id: day, solves, hard } of days) {
      recentActivity[day] = solves;
      if (day < WINDOW_DAYS) previousHard += hard;
      else recentHard += hard;
    }
    const hardGrowthTrend = (recentHard - previousHard) / Math.max(1, recentHard, previousHard);
    return { recentActivity, hardGrowthTrend };
  }

  async getTargetRole(userId: string): Promise<string | undefined> {
    const intent = await CareerIntent.findOne({ userId }).select('dreamRole').lean();
    const dreamRole = intent?.dreamRole?.trim();
    if (dreamRole) return dreamRole;
    if (!isObjectIdOrHexString(userId)) return undefined;

    const profile = await UserProfile.findOne({ userId }).select('targetRole').lean();
    return profile?.targetRole?.trim() || undefined;
  }

  async findByUserId(userId: string, platform?: Platform): Promise<any[]> {
    const query: any = { userId };
    if (platform) {
      query.platform = platform;
    }
    return await DSAProfile.find(query).lean() as any[];
  }

  async findByUserIdAndPlatform(userId: string, platform: Platform): Promise<any | null> {
    return await DSAProfile.findOne({ userId, platform }).lean() as any;
  }

  async create(data: Partial<IDSAProfile>): Promise<IDSAProfile> {
    const profile = new DSAProfile(data);
    return await profile.save();
  }

  async update(userId: string, platform: Platform, data: Partial<IDSAProfile>): Promise<any | null> {
    return await DSAProfile.findOneAndUpdate(
      { userId, platform },
      { $set: data },
      { new: true, upsert: false }
    ).lean() as any;
  }

  async delete(userId: string, platform: Platform): Promise<boolean> {
    const result = await DSAProfile.deleteOne({ userId, platform });
    return result.deletedCount > 0;
  }

  async aggregateByUserId(userId: string): Promise<AggregatedDSAData> {
    const profiles = await DSAProfile.find({ userId }).lean() as any[];

    if (isObjectIdOrHexString(userId)) {
      const owner = new Types.ObjectId(userId);
      const dsaPlatforms = ['leetcode', 'codeforces', 'codechef'];
      const [summary, stats, connections, problems, submissions] = await Promise.all([
        reconcileUserDsaSummary(userId),
        PlatformStats.find({ userId: owner, platformName: { $in: dsaPlatforms } }).lean(),
        ConnectedPlatform.find({ userId: owner, platformName: { $in: dsaPlatforms } })
          .select('platformName username lastSyncedAt syncStatus isConnected').lean(),
        DsaProblem.find({ userId: owner })
          .select('platform problemKey externalId title url tags category status difficulty difficultyKnown').lean(),
        DsaSubmission.aggregate<{ _id: Types.ObjectId; tags: string[][]; dates: string[] }>([
          { $match: { userId: owner, status: 'accepted' } },
          { $group: {
            _id: '$problemId',
            tags: { $addToSet: '$topicTags' },
            dates: { $addToSet: { $dateToString: { format: '%Y-%m-%d', date: '$submittedAt' } } },
          } },
        ]),
      ]);

      const activeConnections = connections.filter(connection => connection.isConnected);
      // Legacy-only users can still read their manually entered counts.
      if (summary.platformOverview.length || summary.identifiedSolved || connections.length || profiles.length === 0) {
        const acceptedById = new Map(submissions.map(submission => [String(submission._id), submission]));
        const topicBreakdown = createEmptyTopicBreakdown();
        const leetcodeTopics = createEmptyTopicBreakdown();
        const topicExamples: NonNullable<AggregatedDSAData['topicExamples']> = {};
        const topicDifficultyBreakdown: TopicDifficultyBreakdownMap = {};
        const seen = new Map<string, Set<keyof TopicBreakdown>>();
        for (const problem of problems) {
          const id = String(problem._id);
          const accepted = acceptedById.get(id);
          if (problem.status !== 'solved' && !accepted) continue;
          const identity = dsaProblemIdentity(problem);
          const key = problem.problemKey ?? identity.key ?? id;
          const platform = key.includes(':') ? key.split(':', 1)[0] : identity.platform;
          const counted = seen.get(key) ?? new Set<keyof TopicBreakdown>();
          seen.set(key, counted);
          for (const tag of [...(problem.tags ?? []), ...(accepted?.tags.flat() ?? []), problem.category]) {
            if (!tag) continue;
            const topic = mapTagToTopicKey(tag);
            if (!topic || counted.has(topic)) continue;
            counted.add(topic);
            const counts = platform === 'leetcode' ? leetcodeTopics : topicBreakdown;
            counts[topic]++;
            if (platform !== 'codeforces' && platform !== 'codechef' && problem.difficultyKnown !== false) {
              const difficulty = topicDifficultyBreakdown[topic] ?? { easy: 0, medium: 0, hard: 0 };
              difficulty[problem.difficulty]++;
              topicDifficultyBreakdown[topic] = difficulty;
            }
            if (/^https?:\/\//i.test(problem.url)) {
              const examples = topicExamples[topic] ??= [];
              if (examples.length < 5) examples.push({ title: problem.title, url: problem.url });
            }
          }
        }

        const currentStats = stats.filter(stat => {
          const connection = connections.find(item => item.platformName === stat.platformName);
          return !connection || (connection.isConnected && connection.username.toLowerCase() === stat.username.toLowerCase());
        });
        const reportedTopics = createEmptyTopicBreakdown();
        const raw = currentStats.find(stat => stat.platformName === 'leetcode')?.rawData as {
          tagProblemCounts?: Record<string, Array<{ tagSlug?: string; tagName?: string; problemsSolved?: number }>>;
        } | undefined;
        for (const bucket of Object.values(raw?.tagProblemCounts ?? {})) {
          if (!Array.isArray(bucket)) continue;
          for (const entry of bucket) {
            const topic = mapTagToTopicKey(entry.tagSlug ?? entry.tagName ?? '');
            const count = entry.problemsSolved;
            if (topic && typeof count === 'number' && Number.isInteger(count) && count >= 0) {
              reportedTopics[topic] = Math.max(reportedTopics[topic], count);
            }
          }
        }
        for (const topic of Object.keys(topicBreakdown) as Array<keyof TopicBreakdown>) {
          topicBreakdown[topic] += Math.max(leetcodeTopics[topic], reportedTopics[topic]);
        }

        const days = new Set(submissions.flatMap(submission => submission.dates));
        const streaks = computeStreaksFromDateKeys(days);
        const timestamps = activeConnections.map(connection => connection.lastSyncedAt)
          .concat(currentStats.map(stat => stat.fetchedAt))
          .filter((date): date is Date => date instanceof Date);
        const { easy, medium, hard, unknown } = summary.readinessDifficulty;
        const cfRawBands = (currentStats.find(stat => stat.platformName === 'codeforces')?.rawData as any)?.ratingBands;
        const codeforcesRatingBands = cfRawBands && typeof cfRawBands === 'object'
          ? {
              '800-1100': Number(cfRawBands['800-1100'] ?? 0),
              '1200-1400': Number(cfRawBands['1200-1400'] ?? 0),
              '1500-1700': Number(cfRawBands['1500-1700'] ?? 0),
              '1800+': Number(cfRawBands['1800+'] ?? 0),
              unrated: Number(cfRawBands.unrated ?? 0),
            }
          : undefined;
        return {
          totalSolved: summary.totals.solved,
          easySolved: easy,
          mediumSolved: medium,
          hardSolved: hard,
          unknownSolved: unknown,
          identifiedSolved: summary.identifiedSolved,
          solvedProblemKeys: summary.solvedProblemKeys,
          topicExamples,
          pendingSources: activeConnections.filter(connection => !connection.lastSyncedAt).length,
          staleSources: activeConnections.filter(connection =>
            connection.lastSyncedAt && Date.now() - connection.lastSyncedAt.getTime() >= 7 * DAY_MS
          ).length,
          failedSources: activeConnections.filter(connection => connection.syncStatus === 'error').length,
          ...streaks,
          topicBreakdown,
          topicDifficultyBreakdown,
          isVerified: currentStats.length > 0 || submissions.length > 0,
          lastSyncedAt: timestamps.length ? new Date(Math.max(...timestamps.map(date => date.getTime()))) : null,
          platforms: summary.platformOverview
            .map(item => item.platform)
            .filter((platform): platform is 'leetcode' | 'codeforces' => platform !== 'codechef'),
          platformBreakdown: summary.platformOverview
            .filter(item => item.totalSolved > 0)
            .map(item => ({ platform: item.platform, solved: item.totalSolved })),
          codeforcesRatingBands,
        };
      }
    }

    // Aggregate across all platforms
    const aggregated: AggregatedDSAData = {
      totalSolved: 0,
      easySolved: 0,
      mediumSolved: 0,
      hardSolved: 0,
      currentStreak: 0,
      longestStreak: 0,
      lastSolvedDate: null,
      topicBreakdown: {
        arrays: 0,
        hashing: 0,
        strings: 0,
        linkedList: 0,
        stack: 0,
        queue: 0,
        trees: 0,
        graphs: 0,
        heaps: 0,
        recursion: 0,
        backtracking: 0,
        dp: 0,
        greedy: 0,
        binarySearch: 0,
      },
      isVerified: false,
      lastSyncedAt: null,
      platforms: [],
    };

    profiles.forEach((profile) => {
      aggregated.totalSolved += profile.totalSolved;
      aggregated.easySolved += profile.easySolved;
      aggregated.mediumSolved += profile.mediumSolved;
      aggregated.hardSolved += profile.hardSolved;
      aggregated.currentStreak = Math.max(aggregated.currentStreak, profile.currentStreak);
      aggregated.longestStreak = Math.max(aggregated.longestStreak, profile.longestStreak);
      
      if (profile.lastSolvedDate) {
        if (!aggregated.lastSolvedDate || profile.lastSolvedDate > aggregated.lastSolvedDate) {
          aggregated.lastSolvedDate = profile.lastSolvedDate;
        }
      }

      if (profile.lastSyncedAt) {
        if (!aggregated.lastSyncedAt || profile.lastSyncedAt > aggregated.lastSyncedAt) {
          aggregated.lastSyncedAt = profile.lastSyncedAt;
        }
      }

      aggregated.isVerified = aggregated.isVerified || profile.isVerified;
      aggregated.platforms.push(profile.platform);

      // Aggregate topic breakdown
      Object.entries(profile.topicBreakdown).forEach(([topic, count]) => {
        const topicKey = topic as keyof TopicBreakdown;
        if (topicKey in aggregated.topicBreakdown) {
          aggregated.topicBreakdown[topicKey] += (count as number);
        }
      });
    });

    return aggregated;
  }
}

export const dsaRepository = new DSARepository();
