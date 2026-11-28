import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Types } from 'mongoose';
import { PDFParse } from 'pdf-parse';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { User } from '../../../db/models/index.js';
import { errorHandler } from '../../../middleware/error.js';
import {
  generateConceptModulePdf,
  generateConceptPdf,
} from '../../../modules/readiness/concepts/conceptPdf.service.js';
import { CS_CONCEPTS_CATALOG } from '../../../modules/readiness/concepts/csConceptsCatalog.js';
import { SYSTEM_DESIGN_CATALOG } from '../../../modules/readiness/concepts/systemDesignCatalog.js';
import { readinessRoutes } from '../../../modules/readiness/index.js';
import { mountApiRoutes } from '../../../routes/mount.js';

const testDbUserId = new Types.ObjectId().toHexString();

vi.mock('../../../middleware/auth.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../middleware/auth.js')>()),
  authMiddleware: (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const id = req.get('x-test-user');
    if (!id) return res.sendStatus(401);
    const email = req.get('x-test-email') || '';
    Object.assign(req, { user: { id, email } });
    next();
  },
}));

let server: Server;
let origin: string;

beforeAll(async () => {
  await User.init();

  const app = express();
  app.use(express.json());
  const routes = express.Router();
  routes.use('/readiness', readinessRoutes);
  mountApiRoutes(app, routes);
  app.use(errorHandler);

  await new Promise<void>((resolve) => {
    server = app.listen(0, '127.0.0.1', () => resolve());
  });
  const addr = server.address() as AddressInfo;
  origin = `http://127.0.0.1:${addr.port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) => {
    server?.close((err) => (err ? reject(err) : resolve()));
  });
});

describe('CS & System Design Curriculum Completeness + CS Watermarked PDF Engine', () => {
  it('validates all 32 CS Concepts (6 modules) & 26 System Design topics have diagrams, notes, 5+ Q&As & direct YouTube links', () => {
    expect(CS_CONCEPTS_CATALOG).toHaveLength(32);
    expect(SYSTEM_DESIGN_CATALOG).toHaveLength(26);

    const coreCs = CS_CONCEPTS_CATALOG.filter(
      (c) => !c.isOptional && !c.isBehavioral && c.subTrack !== 'behavioral'
    );
    const optionalDs = CS_CONCEPTS_CATALOG.filter((c) => c.isOptional);
    const behavioral = CS_CONCEPTS_CATALOG.filter(
      (c) => Boolean(c.isBehavioral || c.subTrack === 'behavioral')
    );

    expect(coreCs).toHaveLength(23);
    expect(optionalDs).toHaveLength(6);
    expect(behavioral).toHaveLength(3);

    for (const concept of [...CS_CONCEPTS_CATALOG, ...SYSTEM_DESIGN_CATALOG]) {
      expect(concept.moduleId).toBeTruthy();
      expect(concept.moduleTitle).toBeTruthy();
      expect(concept.moduleOrder).toBeGreaterThanOrEqual(1);
      expect(concept.subtopicOrder).toBeGreaterThanOrEqual(1);
      expect(concept.diagramSvg).toContain('<svg');
      expect(concept.studyNotes?.coreDeepDive.length).toBeGreaterThanOrEqual(2);
      expect(concept.studyNotes?.capacityAndScale.length).toBeGreaterThanOrEqual(2);
      expect(concept.studyNotes?.failureModes.length).toBeGreaterThanOrEqual(2);
      expect(concept.rapidQA.length).toBeGreaterThanOrEqual(5);
      expect(concept.youtubeLinks?.length).toBeGreaterThanOrEqual(1);
      for (const link of concept.youtubeLinks ?? []) {
        expect(link.url).toMatch(/^https:\/\/www\.youtube\.com\/(watch\?v=|playlist\?list=)/);
      }
    }
  });

  it('compiles all 32 CS Concepts topics and 6 module packs cleanly via WebAssembly Typst without Chromium', async () => {
    const user = { userId: 'cs-pdf-user-1', email: 'cs-student@devtrack.io' };

    for (const topic of CS_CONCEPTS_CATALOG) {
      const result = await generateConceptPdf('cs-concepts', topic.id, user);
      expect(result.filename).toBe(`devtrack-cs-${topic.id}.pdf`);
      expect(result.pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(result.pdf.byteLength).toBeGreaterThan(2000);
    }

    const moduleIds = [...new Set(CS_CONCEPTS_CATALOG.map((c) => c.moduleId!))];
    expect(moduleIds).toHaveLength(6);
    for (const modId of moduleIds) {
      const pack = await generateConceptModulePdf('cs-concepts', modId, user);
      expect(pack.filename).toBe(`devtrack-cs-${modId}.pdf`);
      expect(pack.pdf.subarray(0, 5).toString()).toBe('%PDF-');
    }
  }, 60_000);

  it('enforces auth, no-store cache headers, and DB-resolved email watermark provenance on cs-concepts PDF routes', async () => {
    await User.create({
      _id: testDbUserId,
      clerkId: `clerk-cs-${testDbUserId}`,
      email: 'verified-cs@example.com',
      username: `cspdf_${testDbUserId.slice(-6)}`,
      displayName: 'CS Learner',
    });

    const unauth = await fetch(
      `${origin}/api/v1/readiness/concepts/cs-concepts/cs-dbms-sql-window-cte/pdf`
    );
    expect(unauth.status).toBe(401);

    const missing = await fetch(
      `${origin}/api/v1/readiness/concepts/cs-concepts/cs-nonexistent-topic/pdf`,
      { headers: { 'x-test-user': testDbUserId } }
    );
    expect(missing.status).toBe(404);

    // Spoofed email query parameter must be completely ignored
    const topicRes = await fetch(
      `${origin}/api/v1/readiness/concepts/cs-concepts/cs-dbms-sql-window-cte/pdf?email=spoofed@evil.test`,
      { headers: { 'x-test-user': testDbUserId } }
    );
    expect(topicRes.status).toBe(200);
    expect(topicRes.headers.get('content-type')).toMatch(/^application\/pdf/i);
    expect(topicRes.headers.get('cache-control')).toBe('private, no-store');
    expect(topicRes.headers.get('content-disposition')).toBe(
      'attachment; filename="devtrack-cs-cs-dbms-sql-window-cte.pdf"'
    );

    const buf = Buffer.from(await topicRes.arrayBuffer());
    const parser = new (PDFParse as any)({ data: new Uint8Array(buf) });
    const textRes = await parser.getText();
    await parser.destroy();
    const extracted = textRes?.pages
      ? textRes.pages.map((p: any) => p.text).join('\n')
      : textRes?.text || '';
    expect(extracted).toContain('verified-cs@example.com');
    expect(extracted).not.toContain('spoofed@evil.test');

    const modRes = await fetch(
      `${origin}/api/v1/readiness/concepts/cs-concepts/module/cs-mod-3/pdf`,
      { headers: { 'x-test-user': testDbUserId } }
    );
    expect(modRes.status).toBe(200);
    expect(modRes.headers.get('content-disposition')).toBe(
      'attachment; filename="devtrack-cs-cs-mod-3.pdf"'
    );
  }, 30_000);
});
