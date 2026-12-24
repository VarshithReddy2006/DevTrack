import { randomUUID } from 'node:crypto';
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import type { Queue } from '../../shared/mongo/jobQueue.js';

vi.mock('../../shared/logger.js', () => ({
  logger: { info: vi.fn(), warn: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

async function waitForJobState(job: Awaited<ReturnType<Queue['add']>>, target: string, timeoutMs = 15_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    const state = await job.getState();
    if (state === target) return state;
    await new Promise((r) => setTimeout(r, 100));
  }
  return job.getState();
}

const live = process.env.WORKER_TEST_MONGO === '1' ? describe : describe.skip;
live('registered production consumers with MongoDB-backed job queue (zero Redis)', () => {
  let mongo: MongoMemoryServer | undefined;
  let runtime: ReturnType<typeof import('../../workers/worker-runtime.js')['createWorkerRuntime']> | undefined;
  let queueFactory: typeof import('../../shared/jobs/queueFactory.js');
  const queues: Queue[] = [];
  let sessionId: string;
  let userId: string;

  beforeAll(async () => {
    if (process.env.MONGODB_URI) throw new Error('Unset MONGODB_URI: this suite provisions its own database');
    mongo = await MongoMemoryServer.create({ binary: { version: '7.0.14' } });
    await mongoose.connect(mongo.getUri());
    userId = new mongoose.Types.ObjectId().toHexString();
    sessionId = randomUUID();
    const { ResumeProfile } = await import('../../db/models/resumeProfile.model.js');
    const { ResumeSession } = await import('../../db/models/resumeSession.model.js');
    await ResumeProfile.create({ userId });
    await ResumeSession.create({
      sessionId,
      userId,
      currentStage: 'ATS_ANALYZING',
      uploadMetadata: {
        originalFilename: 'fixture.txt',
        fileType: 'txt',
        fileSize: 100,
        mimeType: 'text/plain',
        uploadPath: '/fixture',
        uploadedAt: new Date(),
      },
      parsedContent: {
        text: 'Summary\nSoftware developer.\nExperience\nBuilt web applications.\nSkills\nTypeScript Python MongoDB\nEducation\nComputer Science',
        sections: {},
        headings: [],
        bullets: [],
        links: [],
        metadata: {},
        parsingDiagnostics: { confidence: 1, warnings: [], errors: [] },
      },
      timestamps: { uploadedAt: new Date(), lastUpdated: new Date() },
    });
    const { createWorkerRuntime, workerDefinitions } = await import('../../workers/worker-runtime.js');
    const selected = workerDefinitions.filter((d) => ['readiness-dsa', 'resume-ats'].includes(d.queueName!));
    expect(selected).toHaveLength(2);
    runtime = createWorkerRuntime('all', { validate: async () => {}, connect: async () => {}, disconnect: async () => {} }, selected);
    await runtime.start();
    queueFactory = await import('../../shared/jobs/queueFactory.js');
    for (const name of ['readiness-dsa', 'resume-ats']) {
      queues.push(queueFactory.getOrCreateQueue(name));
    }
  }, 30000);

  afterAll(async () => {
    try {
      await runtime?.stop();
    } finally {
      await Promise.all(queues.map((queue) => queue.obliterate()));
      await queueFactory?.closeAllQueues();
      await mongoose.disconnect();
      await mongo?.stop();
    }
  });

  it('processes readiness-dsa and persists a readiness result', async () => {
    const job = await queues[0].add('rebuild', { userId, platform: 'leetcode' }, { attempts: 1 });
    expect(await waitForJobState(job, 'completed')).toBe('completed');
    const { ReadinessDsa } = await import('../../db/models/readinessDsa.model.js');
    expect(await ReadinessDsa.findOne({ userId })).toMatchObject({ totalSolves: 0 });
  });

  it('processes resume-ats and persists completed ATS analysis', async () => {
    const job = await queues[1].add('analyze', { sessionId }, { attempts: 1 });
    expect(await waitForJobState(job, 'completed')).toBe('completed');
    const { ResumeSession } = await import('../../db/models/resumeSession.model.js');
    const session = await ResumeSession.findOne({ sessionId });
    expect(session?.atsState.analyzed).toBe(true);
    expect(session?.atsState.atsScore).toEqual(expect.any(Number));
  });
});
