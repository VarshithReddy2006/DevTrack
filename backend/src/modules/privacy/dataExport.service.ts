// src/modules/privacy/dataExport.service.ts — GDPR Data Portability Export Service
import zlib from 'zlib';
import { randomUUID } from 'crypto';
import { Types } from 'mongoose';
import {
  User,
  UserProfile,
  UserSettings,
  DsaSubmission,
  DsaProfile,
  DsaTopicProgress,
  Project,
  ProjectTask,
  ResumeProfile,
  ResumeVersion,
  ResumeBulletRevision,
  InterviewReport,
  JobTarget,
  PublicProfile,
  FocusSession,
  UserQuestProgress,
  UserStreakLog,
  UserXp,
  XpTransaction,
  DailyActivity,
  RevisionCard,
  Mission,
  LeagueStanding,
} from '../../db/models/index.js';
import { logger } from '../../shared/logger.js';
import { eventBus } from '../../shared/sse/index.js';
import { getRedisClient, isRedisConfigured } from '../../shared/redis/index.js';

export interface ExportFileEntry {
  name: string;
  content: string | Buffer;
}

export interface ExportMetadata {
  userId: string;
  generatedAt: string;
  expiresAt: string;
  categories: Record<string, number>;
  archiveBytes: number;
}

// In-memory token store for export downloads (fallback only when Redis is unavailable, bounded to prevent heap exhaustion)
export const MAX_IN_MEMORY_EXPORTS = 50;
export const MAX_IN_MEMORY_EXPORT_BYTES = 50 * 1024 * 1024; // 50 MB
const EXPORT_TTL_SECONDS = 24 * 60 * 60; // 24 hours
const inMemoryExportStore = new Map<string, { buffer: Buffer; expiresAt: number; userId: string }>();

const exportArchiveKey = (token: string): string => `privacy:export:${token}`;
const exportOwnerKey = (token: string): string => `privacy:export:user:${token}`;
const exportUserTokensKey = (userId: string): string => `privacy:export:tokens:${userId}`;

const UNAVAILABLE_REDIS_STATUSES = new Set(['wait', 'connecting', 'reconnecting', 'close', 'end']);

/**
 * Returns true only when Redis is configured and its client is not in a
 * disconnected/transitional state where commands with `maxRetriesPerRequest: null` would hang.
 */
export function isRedisAvailable(): boolean {
  if (!isRedisConfigured()) {
    return false;
  }
  try {
    const status = getRedisClient()?.status;
    return !status || !UNAVAILABLE_REDIS_STATUSES.has(status);
  } catch {
    return false;
  }
}

function pruneInMemoryExports(now: number, incomingBytes = 0): void {
  let totalBytes = 0;
  for (const [token, data] of inMemoryExportStore.entries()) {
    if (data.expiresAt <= now) {
      inMemoryExportStore.delete(token);
    } else {
      totalBytes += data.buffer.length;
    }
  }
  while (
    inMemoryExportStore.size >= MAX_IN_MEMORY_EXPORTS ||
    (inMemoryExportStore.size > 0 && totalBytes + incomingBytes > MAX_IN_MEMORY_EXPORT_BYTES)
  ) {
    const oldestKey = inMemoryExportStore.keys().next().value;
    if (!oldestKey) break;
    const evicted = inMemoryExportStore.get(oldestKey);
    if (evicted) totalBytes -= evicted.buffer.length;
    inMemoryExportStore.delete(oldestKey);
  }
}

// Clean up expired in-memory exports periodically
setInterval(() => {
  const now = Date.now();
  for (const [token, data] of inMemoryExportStore.entries()) {
    if (data.expiresAt <= now) {
      inMemoryExportStore.delete(token);
    }
  }
}, 60_000).unref();

/**
 * Creates a standard PKZIP archive buffer from file entries using built-in Node.js zlib.
 * Does not depend on external native binaries or third-party packages.
 */
export function buildZipArchive(files: ExportFileEntry[]): Buffer {
  const localHeaders: Buffer[] = [];
  const centralHeaders: Buffer[] = [];
  let offset = 0;

  for (const file of files) {
    const rawData = Buffer.isBuffer(file.content)
      ? file.content
      : Buffer.from(file.content, 'utf8');

    const compressed = zlib.deflateRawSync(rawData);
    const crc = zlib.crc32(rawData);
    const nameBuf = Buffer.from(file.name, 'utf8');

    // Local file header (30 bytes + filename)
    const lh = Buffer.alloc(30 + nameBuf.length);
    lh.writeUInt32LE(0x04034b50, 0); // Signature
    lh.writeUInt16LE(20, 4);         // Version needed (2.0)
    lh.writeUInt16LE(0, 6);          // General purpose bit flag
    lh.writeUInt16LE(8, 8);          // Compression method: DEFLATE (8)
    lh.writeUInt16LE(0, 10);         // Last mod time
    lh.writeUInt16LE(0, 12);         // Last mod date
    lh.writeUInt32LE(crc, 14);       // CRC-32
    lh.writeUInt32LE(compressed.length, 18); // Compressed size
    lh.writeUInt32LE(rawData.length, 22);    // Uncompressed size
    lh.writeUInt16LE(nameBuf.length, 26);    // Filename length
    lh.writeUInt16LE(0, 28);                 // Extra field length
    nameBuf.copy(lh, 30);

    localHeaders.push(lh, compressed);

    // Central directory file header (46 bytes + filename)
    const ch = Buffer.alloc(46 + nameBuf.length);
    ch.writeUInt32LE(0x02014b50, 0); // Signature
    ch.writeUInt16LE(20, 4);         // Version made by
    ch.writeUInt16LE(20, 6);         // Version needed
    ch.writeUInt16LE(0, 8);          // Flags
    ch.writeUInt16LE(8, 10);         // Compression method: DEFLATE
    ch.writeUInt16LE(0, 12);         // Mod time
    ch.writeUInt16LE(0, 14);         // Mod date
    ch.writeUInt32LE(crc, 16);       // CRC-32
    ch.writeUInt32LE(compressed.length, 20); // Compressed size
    ch.writeUInt32LE(rawData.length, 24);    // Uncompressed size
    ch.writeUInt16LE(nameBuf.length, 28);    // Filename length
    ch.writeUInt16LE(0, 30);                 // Extra field length
    ch.writeUInt16LE(0, 32);                 // Comment length
    ch.writeUInt16LE(0, 34);                 // Disk number start
    ch.writeUInt16LE(0, 36);                 // Internal file attributes
    ch.writeUInt32LE(0, 38);                 // External file attributes
    ch.writeUInt32LE(offset, 42);            // Relative offset of local header
    nameBuf.copy(ch, 46);

    centralHeaders.push(ch);
    offset += lh.length + compressed.length;
  }

  const cdOffset = offset;
  const cdBuf = Buffer.concat(centralHeaders);
  const eocd = Buffer.alloc(22);
  eocd.writeUInt32LE(0x06054b50, 0);       // End of central directory signature
  eocd.writeUInt16LE(0, 4);                // Disk number
  eocd.writeUInt16LE(0, 6);                // Disk with start of CD
  eocd.writeUInt16LE(files.length, 8);     // Total entries on disk
  eocd.writeUInt16LE(files.length, 10);    // Total entries
  eocd.writeUInt32LE(cdBuf.length, 12);    // Size of central directory
  eocd.writeUInt32LE(cdOffset, 16);        // Offset of CD
  eocd.writeUInt16LE(0, 20);               // Comment length

  return Buffer.concat([...localHeaders, cdBuf, eocd]);
}

/** Strips internal Mongoose version/private keys before serializing records into the user archive. */
function sanitizeExportRecords(
  records: Record<string, any>[],
  internalKeys: readonly string[] = []
): Record<string, unknown>[] {
  return records.map((doc) => {
    const cleaned: Record<string, unknown> = { ...doc };
    delete cleaned.__v;
    for (const key of internalKeys) {
      delete cleaned[key];
    }
    return cleaned;
  });
}

/**
 * Extracts and compiles all personal data for a given user into machine-readable JSON files,
 * then packages them into a portable ZIP archive.
 */
export async function generateDataExport(userId: string): Promise<{ archiveBuffer: Buffer; metadata: ExportMetadata }> {
  const userObjectId = Types.ObjectId.isValid(userId) ? new Types.ObjectId(userId) : null;
  const userFilter = userObjectId ? { $or: [{ userId: userObjectId }, { userId: String(userId) }] } : { userId };

  logger.info('[privacy-export] Compiling data portability archive', { userId });

  const [
    userDoc,
    userProfile,
    userSettings,
    dsaSubmissions,
    dsaProfile,
    dsaTopics,
    projects,
    resumeProfiles,
    resumeVersions,
    resumeBulletRevisions,
    interviews,
    jobTargets,
    publicProfile,
    focusSessions,
    questProgress,
    streakLogs,
    xpData,
    xpTransactions,
    dailyActivities,
    revisionCards,
    missions,
    leagueStandings,
  ] = await Promise.all([
    User?.findById ? User.findById(userId).lean().catch(() => null) : Promise.resolve(null),
    UserProfile?.findOne ? UserProfile.findOne(userFilter).lean().catch(() => null) : Promise.resolve(null),
    UserSettings?.findOne ? UserSettings.findOne(userFilter).lean().catch(() => null) : Promise.resolve(null),
    DsaSubmission?.find ? DsaSubmission.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    DsaProfile?.findOne ? DsaProfile.findOne(userFilter).lean().catch(() => null) : Promise.resolve(null),
    DsaTopicProgress?.find ? DsaTopicProgress.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    Project?.find ? Project.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    ResumeProfile?.find ? ResumeProfile.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    ResumeVersion?.find ? ResumeVersion.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    ResumeBulletRevision?.find ? ResumeBulletRevision.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    InterviewReport?.find ? InterviewReport.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    JobTarget?.find ? JobTarget.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    PublicProfile?.findOne ? PublicProfile.findOne(userFilter).lean().catch(() => null) : Promise.resolve(null),
    FocusSession?.find ? FocusSession.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    UserQuestProgress?.find ? UserQuestProgress.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    UserStreakLog?.find ? UserStreakLog.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    UserXp?.findOne ? UserXp.findOne(userFilter).lean().catch(() => null) : Promise.resolve(null),
    XpTransaction?.find ? XpTransaction.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    DailyActivity?.find ? DailyActivity.find(userFilter).lean().catch(() => []) : Promise.resolve([]),
    RevisionCard?.find ? RevisionCard.find(userFilter).sort({ dueAt: 1 }).lean().catch(() => []) : Promise.resolve([]),
    Mission?.find ? Mission.find(userFilter).sort({ createdAt: -1 }).lean().catch(() => []) : Promise.resolve([]),
    LeagueStanding?.find ? LeagueStanding.find(userFilter).sort({ weekKey: -1 }).lean().catch(() => []) : Promise.resolve([]),
  ]);

  const sanitizedRevisionCards = sanitizeExportRecords(revisionCards || []);
  const sanitizedMissions = sanitizeExportRecords(missions || [], [
    'periodKey',
    'templateKey',
    'generationCalibration',
    'completedByFocusSessionId',
  ]);
  const sanitizedLeagueStandings = sanitizeExportRecords(leagueStandings || []);

  const projectIds = (projects || []).map((p: any) => p._id);
  const projectTasks = projectIds.length > 0 && ProjectTask?.find
    ? await ProjectTask.find({ projectId: { $in: projectIds } }).lean().catch(() => [])
    : [];

  const projectsWithTasks = (projects || []).map((p: any) => ({
    ...p,
    tasks: projectTasks.filter((t: any) => String(t.projectId) === String(p._id)),
  }));

  const sanitizedUser = userDoc
    ? {
        id: userDoc._id,
        email: userDoc.email,
        username: userDoc.username,
        role: userDoc.role,
        joinedAt: userDoc.joinedAt,
        lastActiveAt: userDoc.lastActiveAt,
      }
    : null;

  const categories = {
    user: sanitizedUser ? 1 : 0,
    profile: userProfile ? 1 : 0,
    settings: userSettings ? 1 : 0,
    dsaSubmissions: dsaSubmissions.length,
    projects: projects.length,
    resumes: resumeProfiles.length + resumeVersions.length,
    interviews: interviews.length,
    jobTargets: jobTargets.length,
    activityLogs: focusSessions.length + streakLogs.length + dailyActivities.length,
    quests: questProgress.length,
    xpRecords: (xpData ? 1 : 0) + xpTransactions.length,
    revisionCards: sanitizedRevisionCards.length,
    missions: sanitizedMissions.length,
    leagueStandings: sanitizedLeagueStandings.length,
  };

  const now = new Date();
  const expires = new Date(now.getTime() + 24 * 60 * 60 * 1000);

  const metadata: ExportMetadata = {
    userId,
    generatedAt: now.toISOString(),
    expiresAt: expires.toISOString(),
    categories,
    archiveBytes: 0,
  };

  const files: ExportFileEntry[] = [
    {
      name: 'metadata.json',
      content: JSON.stringify(metadata, null, 2),
    },
    {
      name: 'account.json',
      content: JSON.stringify({ user: sanitizedUser, profile: userProfile, settings: userSettings }, null, 2),
    },
    {
      name: 'dsa.json',
      content: JSON.stringify({ profile: dsaProfile, topics: dsaTopics, submissions: dsaSubmissions }, null, 2),
    },
    {
      name: 'projects.json',
      content: JSON.stringify(projectsWithTasks, null, 2),
    },
    {
      name: 'resume.json',
      content: JSON.stringify({ profiles: resumeProfiles, versions: resumeVersions, bulletRevisions: resumeBulletRevisions }, null, 2),
    },
    {
      name: 'interviews.json',
      content: JSON.stringify(interviews, null, 2),
    },
    {
      name: 'job-targets.json',
      content: JSON.stringify(jobTargets, null, 2),
    },
    {
      name: 'public-profile.json',
      content: JSON.stringify(publicProfile, null, 2),
    },
    {
      name: 'activity.json',
      content: JSON.stringify({ focusSessions, streakLogs, dailyActivities }, null, 2),
    },
    {
      name: 'progression.json',
      content: JSON.stringify({ xp: xpData, transactions: xpTransactions, quests: questProgress }, null, 2),
    },
    {
      name: 'revision-cards.json',
      content: JSON.stringify(sanitizedRevisionCards, null, 2),
    },
    {
      name: 'missions.json',
      content: JSON.stringify(sanitizedMissions, null, 2),
    },
    {
      name: 'leagues.json',
      content: JSON.stringify(sanitizedLeagueStandings, null, 2),
    },
  ];

  const archiveBuffer = buildZipArchive(files);
  metadata.archiveBytes = archiveBuffer.length;

  logger.info('[privacy-export] Data portability archive created successfully', {
    userId,
    sizeBytes: archiveBuffer.length,
    categories,
  });

  return { archiveBuffer, metadata };
}

/**
 * Stores the generated archive buffer under an expiring token (24h).
 * Persists to Redis when available, falling back to the bounded in-memory store only when Redis cannot be used.
 */
export async function storeExportArchive(userId: string, archiveBuffer: Buffer): Promise<{ token: string; expiresAt: Date }> {
  const token = randomUUID();
  const ttlSeconds = EXPORT_TTL_SECONDS;
  const now = Date.now();
  const expiresAt = new Date(now + ttlSeconds * 1000);
  let storedInRedis = false;

  if (isRedisAvailable()) {
    try {
      const redis = getRedisClient();
      const encodedArchive = archiveBuffer.toString('base64');

      if (typeof (redis as any).multi === 'function') {
        const results = await (redis as any)
          .multi()
          .set(exportArchiveKey(token), encodedArchive, 'EX', ttlSeconds)
          .set(exportOwnerKey(token), userId, 'EX', ttlSeconds)
          .exec();
        if (!Array.isArray(results) || results.length < 2) {
          throw new Error('Redis transaction aborted while storing export archive');
        }
        for (const [cmdErr] of results) {
          if (cmdErr) {
            throw cmdErr;
          }
        }
      } else {
        await redis.set(exportArchiveKey(token), encodedArchive, 'EX', ttlSeconds);
        try {
          await redis.set(exportOwnerKey(token), userId, 'EX', ttlSeconds);
        } catch (ownerErr) {
          await redis.del(exportArchiveKey(token)).catch(() => undefined);
          throw ownerErr;
        }
      }
      storedInRedis = true;

      if (typeof (redis as any).sadd === 'function') {
        try {
          await (redis as any).sadd(exportUserTokensKey(userId), token);
          if (typeof (redis as any).expire === 'function') {
            await (redis as any).expire(exportUserTokensKey(userId), ttlSeconds);
          }
        } catch (indexErr) {
          logger.warn('[privacy-export] Failed to index export token in Redis user set', { userId, error: indexErr });
        }
      }
    } catch (err) {
      logger.warn('[privacy-export] Failed to persist export in Redis, relying on in-memory store', { error: err });
    }
  }

  if (!storedInRedis) {
    // Bounded fallback store when Redis is unavailable or write failed
    pruneInMemoryExports(now, archiveBuffer.length);
    inMemoryExportStore.set(token, {
      buffer: archiveBuffer,
      expiresAt: expiresAt.getTime(),
      userId,
    });
  }

  return { token, expiresAt };
}

/**
 * Retrieves the archive buffer associated with a download token.
 * When expectedUserId is provided, enforces strict ownership verification.
 */
export async function getExportArchiveByToken(token: string, expectedUserId?: string): Promise<Buffer | null> {
  const mem = inMemoryExportStore.get(token);
  if (mem) {
    if (mem.expiresAt <= Date.now()) {
      inMemoryExportStore.delete(token);
    } else {
      if (expectedUserId !== undefined && mem.userId !== expectedUserId) {
        return null;
      }
      return mem.buffer;
    }
  }

  if (isRedisAvailable()) {
    try {
      const redis = getRedisClient();
      if (expectedUserId !== undefined) {
        const owner = await redis.get(exportOwnerKey(token));
        if (!owner || owner !== expectedUserId) {
          return null;
        }
      }
      const b64 = await redis.get(exportArchiveKey(token));
      if (b64) {
        return Buffer.from(b64, 'base64');
      }
    } catch (err) {
      logger.warn('[privacy-export] Failed to fetch export from Redis', { error: err });
    }
  }

  return null;
}

/**
 * Invalidates all active GDPR export tokens and archives for a user across
 * the fallback in-memory store and Redis (`privacy:export:*`).
 */
export async function invalidateUserExportArchives(
  userId: string,
  options: { clearRedis?: boolean } = {}
): Promise<{ inMemoryCleared: number; redisCleared: number }> {
  const targetUserId = String(userId);
  let inMemoryCleared = 0;

  for (const [token, data] of inMemoryExportStore.entries()) {
    if (data.userId === targetUserId) {
      inMemoryExportStore.delete(token);
      inMemoryCleared++;
    }
  }

  let redisCleared = 0;
  if (options.clearRedis !== false && isRedisAvailable()) {
    try {
      const redis = getRedisClient();
      const tokensToDelete = new Set<string>();
      const userTokensKey = exportUserTokensKey(targetUserId);
      let hadUserTokensKey = false;

      if (typeof (redis as any).smembers === 'function') {
        const members = await (redis as any).smembers(userTokensKey);
        if (Array.isArray(members) && members.length > 0) {
          hadUserTokensKey = true;
          for (const token of members) {
            if (typeof token === 'string' && token.length > 0) {
              tokensToDelete.add(token);
            }
          }
        }
      }

      if (typeof (redis as any).scan === 'function') {
        let cursor = '0';
        do {
          const [nextCursor, keys] = await (redis as any).scan(
            cursor,
            'MATCH',
            'privacy:export:user:*',
            'COUNT',
            100
          );
          cursor = nextCursor;
          if (Array.isArray(keys) && keys.length > 0) {
            const ownerKeys = keys.filter(
              (k: unknown): k is string => typeof k === 'string' && k.startsWith('privacy:export:user:')
            );
            if (ownerKeys.length > 0) {
              const owners =
                typeof (redis as any).mget === 'function'
                  ? await (redis as any).mget(...ownerKeys)
                  : await Promise.all(ownerKeys.map((k) => redis.get(k)));
              for (let i = 0; i < ownerKeys.length; i++) {
                if (owners?.[i] === targetUserId) {
                  const token = ownerKeys[i].slice('privacy:export:user:'.length);
                  if (token) tokensToDelete.add(token);
                }
              }
            }
          }
        } while (cursor !== '0');
      }

      const keysToDelete: string[] = [];
      for (const token of tokensToDelete) {
        keysToDelete.push(exportArchiveKey(token), exportOwnerKey(token));
      }
      if (hadUserTokensKey) {
        keysToDelete.push(userTokensKey);
      }

      if (keysToDelete.length > 0) {
        await redis.del(...keysToDelete);
        redisCleared += keysToDelete.length;
      }
    } catch (err) {
      logger.warn('[privacy-export] Failed to purge export tokens from Redis during erasure', {
        userId: targetUserId,
        error: err,
      });
    }
  }

  return { inMemoryCleared, redisCleared };
}

/**
 * Orchestrates export generation, storage, and notification to user via SSE.
 */
export async function generateAndNotifyDataExport(userId: string): Promise<{ token: string; downloadUrl: string; expiresAt: string }> {
  const { archiveBuffer, metadata } = await generateDataExport(userId);
  const { token, expiresAt } = await storeExportArchive(userId, archiveBuffer);
  const downloadUrl = `/api/v2/privacy/export/download/${token}`;

  try {
    await eventBus.publishEnvelope(userId, 'privacy.export_ready' as any, {
      downloadUrl,
      expiresAt: expiresAt.toISOString(),
      archiveBytes: archiveBuffer.length,
      categories: metadata.categories,
    });
    logger.info('[privacy-export] Dispatched privacy.export_ready SSE event', { userId, token });
  } catch (err) {
    logger.warn('[privacy-export] Failed to dispatch SSE notification', { userId, error: err });
  }

  return {
    token,
    downloadUrl,
    expiresAt: expiresAt.toISOString(),
  };
}
