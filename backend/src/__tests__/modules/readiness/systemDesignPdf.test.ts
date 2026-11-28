import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Types } from 'mongoose';
import { PDFParse } from 'pdf-parse';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { User } from '../../../db/models/index.js';
import { errorHandler } from '../../../middleware/error.js';
import { SYSTEM_DESIGN_CATALOG } from '../../../modules/readiness/concepts/systemDesignCatalog.js';
import {
  buildWatermarkContext,
  escapeTypstContent,
  findSystemDesignConcept,
  findSystemDesignModuleConcepts,
  generateSystemDesignConceptPdf,
  generateSystemDesignModulePdf,
  renderSystemDesignModuleTypst,
  renderSystemDesignTopicTypst,
} from '../../../modules/readiness/concepts/systemDesignPdf.service.js';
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
  server = await new Promise<Server>((resolve) => {
    const running = app.listen(0, '127.0.0.1', () => resolve(running));
  });
  origin = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
});

describe('System Design Typst + Resvg Watermarked PDF Engine', () => {
  it('escapes user emails cleanly against Typst injection and embeds diagonal + footer provenance', async () => {
    const maliciousLikeEmail = 'alice+test#1@devtrack.app';
    const concept = findSystemDesignConcept('sd-caching-patterns');
    const wm = buildWatermarkContext({
      userId: 'user-1',
      email: maliciousLikeEmail,
      resourceId: concept.id,
      now: new Date('2026-11-28T12:00:00Z'),
    });

    const { typstSource, assets } = await renderSystemDesignTopicTypst(concept, wm, 'unit1');

    expect(assets).toHaveLength(1);
    expect(assets[0]!.content.subarray(0, 8).toString('hex')).toBe('89504e470d0a1a0a');
    expect(typstSource).toContain(`Licensed to: ${escapeTypstContent(maliciousLikeEmail)}`);
    expect(typstSource).toContain('rotate(-35deg');
    expect(typstSource).toContain(`Issued to ${escapeTypstContent(maliciousLikeEmail)}`);
    expect(typstSource).toContain(`ID ${wm.traceHash}`);
    expect(typstSource).toContain('#set document(');
    expect(typstSource).toContain('breakable: false');
    for (const yt of concept.youtubeLinks) {
      expect(typstSource).toContain(`#link("${yt.url}")`);
    }
  });

  it('compiles all 26 individual System Design topics and full module pack via WebAssembly Typst without Chromium', async () => {
    for (const topic of SYSTEM_DESIGN_CATALOG) {
      const result = await generateSystemDesignConceptPdf(topic.id, {
        userId: 'user-compile-all',
        email: 'architect@devtrack.app',
      });
      expect(result.filename).toBe(`devtrack-sd-${topic.id}.pdf`);
      expect(result.pdf.subarray(0, 5).toString()).toBe('%PDF-');
      expect(result.pdf.length).toBeGreaterThan(25_000);
    }

    const modItems = findSystemDesignModuleConcepts('sd-mod-4');
    const { typstSource, assets } = await renderSystemDesignModuleTypst(
      modItems,
      buildWatermarkContext({
        userId: 'user-mod',
        email: 'architect@devtrack.app',
        resourceId: 'sd-mod-4',
      }),
      'modpack'
    );
    expect(assets).toHaveLength(modItems.length);
    expect(typstSource).toContain('#pagebreak(weak: true)');

    const modPdf = await generateSystemDesignModulePdf('sd-mod-4', {
      userId: 'user-mod',
      email: 'architect@devtrack.app',
    });
    expect(modPdf.filename).toBe('devtrack-sd-sd-mod-4.pdf');
    expect(modPdf.pdf.subarray(0, 5).toString()).toBe('%PDF-');
  }, 30_000);

  it('enforces auth, no-store cache control, validation, and server-side email provenance over HTTP', async () => {
    await User.create({
      _id: testDbUserId,
      clerkId: `clerk-${testDbUserId}`,
      email: 'fallback.db+security@devtrack.app',
      username: `pdfuser_${testDbUserId.slice(-6)}`,
      displayName: 'Fallback PDF User',
    });

    const unauthTopic = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/sd-api-protocols/pdf`
    );
    expect(unauthTopic.status).toBe(401);

    const unauthMod = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/module/sd-mod-4/pdf`
    );
    expect(unauthMod.status).toBe(401);

    const badSlug = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/bad!slug/pdf`,
      { headers: { 'x-test-user': testDbUserId } }
    );
    expect(badSlug.status).toBe(400);

    const missingTopic = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/nonexistent-concept/pdf`,
      { headers: { 'x-test-user': testDbUserId } }
    );
    expect(missingTopic.status).toBe(404);

    // Fallback DB User email lookup when req.user.email is empty
    const okTopic = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/sd-api-protocols/pdf`,
      {
        headers: {
          'x-test-user': testDbUserId,
        },
      }
    );
    expect(okTopic.status).toBe(200);
    expect(okTopic.headers.get('content-type')).toMatch(/^application\/pdf/i);
    expect(okTopic.headers.get('cache-control')).toBe('private, no-store');
    expect(okTopic.headers.get('content-disposition')).toContain('devtrack-sd-sd-api-protocols.pdf');
    const topicBytes = Buffer.from(await okTopic.arrayBuffer());
    expect(topicBytes.subarray(0, 5).toString()).toBe('%PDF-');
    const topicParser = new (PDFParse as any)({ data: new Uint8Array(topicBytes) });
    const topicTextRes = await topicParser.getText();
    const topicInfo = await topicParser.getInfo();
    await topicParser.destroy();
    const topicText = topicTextRes?.pages
      ? topicTextRes.pages.map((p: any) => p.text).join('\n')
      : topicTextRes?.text || '';
    expect(topicText).toContain('fallback.db+security@devtrack.app');
    expect(topicText).toContain('DevTrack');
    expect(JSON.stringify(topicInfo)).toContain('fallback.db+security@devtrack.app');

    // Module PDF pack with token email
    const okMod = await fetch(
      `${origin}/api/v1/readiness/concepts/system-design/module/sd-mod-4/pdf`,
      {
        headers: {
          'x-test-user': testDbUserId,
          'x-test-email': 'token.owner@devtrack.app',
        },
      }
    );
    expect(okMod.status).toBe(200);
    expect(okMod.headers.get('cache-control')).toBe('private, no-store');
    expect(okMod.headers.get('content-disposition')).toContain('devtrack-sd-sd-mod-4.pdf');
    const modBytes = Buffer.from(await okMod.arrayBuffer());
    expect(modBytes.subarray(0, 5).toString()).toBe('%PDF-');
    const modParser = new (PDFParse as any)({ data: new Uint8Array(modBytes) });
    const modTextRes = await modParser.getText();
    await modParser.destroy();
    const modText = modTextRes?.pages
      ? modTextRes.pages.map((p: any) => p.text).join('\n')
      : modTextRes?.text || '';
    expect(modText).toContain('token.owner@devtrack.app');
    expect(modText).toContain('DevTrack');
  }, 20_000);
});
