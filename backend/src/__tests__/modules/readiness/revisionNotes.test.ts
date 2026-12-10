import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Types } from 'mongoose';
import { PDFParse } from 'pdf-parse';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { User } from '../../../db/models/index.js';
import { errorHandler } from '../../../middleware/error.js';
import { readinessRoutes } from '../../../modules/readiness/index.js';
import {
  REVISION_SUBJECTS_CATALOG,
  REVISION_SUBJECT_SLUGS,
} from '../../../modules/readiness/revisionNotes/revisionNotesCatalog.js';
import { generateStampedRevisionPdf } from '../../../modules/readiness/revisionNotes/revisionNotesPdf.service.js';
import { mountApiRoutes } from '../../../routes/mount.js';

const aliceUserId = new Types.ObjectId().toHexString();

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

async function extractPdfTextAndInfo(bytes: Buffer) {
  const parser = new (PDFParse as any)({ data: new Uint8Array(bytes) });
  const textRes = await parser.getText();
  const infoRes = await parser.getInfo();
  await parser.destroy();
  const text = textRes?.pages
    ? textRes.pages.map((p: any) => p.text).join('\n')
    : textRes?.text || '';
  return { text, info: infoRes, pages: textRes?.pages ?? [] };
}

describe('Subject Revision Notes & Stamped PDF Library', () => {
  it('exposes exactly 6 subjects (5 CS/SD + dsa) and zero distributed-systems entries in catalog', () => {
    expect(REVISION_SUBJECTS_CATALOG).toHaveLength(6);
    expect(REVISION_SUBJECT_SLUGS).toEqual([
      'oops-lld',
      'operating-systems',
      'dbms-sql',
      'computer-networks',
      'system-design',
      'dsa',
    ]);
    expect(
      REVISION_SUBJECTS_CATALOG.some((s) => s.slug.includes('distributed'))
    ).toBe(false);

    for (const sub of REVISION_SUBJECTS_CATALOG) {
      expect(sub.modules).toHaveLength(sub.moduleCount);
      expect(sub.curatedLinks.length).toBeGreaterThanOrEqual(4);
      for (const link of sub.curatedLinks) {
        expect(link.url).toMatch(/^https:\/\/www\.youtube\.com\//);
      }
    }
  });

  it('stores clean base PDFs in backend/assets/revision-notes without any <YOUR_EMAIL_ID> placeholders and preserves links', async () => {
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const assetsDir = path.resolve(process.cwd(), 'assets/revision-notes');
    const expectedFiles = [
      { file: 'oops-lld.pdf', pages: 43 },
      { file: 'operating-systems.pdf', pages: 29 },
      { file: 'dbms-sql.pdf', pages: 28 },
      { file: 'computer-networks.pdf', pages: 25 },
      { file: 'system-design.pdf', pages: 25 },
      { file: 'dsa.pdf', pages: 25 },
    ];

    for (const item of expectedFiles) {
      const fullPath = path.join(assetsDir, item.file);
      expect(fs.existsSync(fullPath)).toBe(true);
      const buf = fs.readFileSync(fullPath);
      const { text, pages } = await extractPdfTextAndInfo(buf);
      expect(pages).toHaveLength(item.pages);
      expect(text).not.toContain('YOUR_EMAIL_ID');

      // Check clickable annotations preserved
      const doc = await pdfjsLib.getDocument({ data: new Uint8Array(buf), verbosity: 0 }).promise;
      let linkCount = 0;
      for (let i = 1; i <= doc.numPages; i++) {
        const p = await doc.getPage(i);
        const annots = await p.getAnnotations();
        linkCount += annots.filter((a: any) => Boolean(a.url)).length;
      }
      await doc.destroy();
      expect(linkCount).toBeGreaterThanOrEqual(20);
    }
  }, 30_000);

  it('stamps user email on every page and metadata with pdf-lib', async () => {
    const stamped = await generateStampedRevisionPdf({
      slug: 'oops-lld',
      userId: 'unit-user-1',
      email: 'alice.engineer@example.com',
      now: new Date('2026-11-29T00:00:00Z'),
    });

    expect(stamped.filename).toBe('DevTrack-OOPs-and-LLD-Revision-Notes.pdf');
    expect(stamped.pdf.subarray(0, 5).toString()).toBe('%PDF-');

    const { text, info, pages } = await extractPdfTextAndInfo(stamped.pdf);
    expect(pages).toHaveLength(43);
    expect(text).toContain('alice.engineer@example.com');
    expect(text).not.toContain('YOUR_EMAIL_ID');
    expect(pages[0]?.text).toContain('alice.engineer@example.com');
    expect(pages[42]?.text).toContain('alice.engineer@example.com');
    expect(JSON.stringify(info)).toContain('alice.engineer@example.com');
  }, 20_000);

  it('enforces auth, whitelist validation, disposition headers, and server email provenance over HTTP', async () => {
    await User.create({
      _id: aliceUserId,
      clerkId: `clerk-${aliceUserId}`,
      email: 'alice.engineer@example.com',
      username: `alice_${aliceUserId.slice(-6)}`,
      displayName: 'Alice Engineer',
    });

    // Unauthenticated rejected
    expect((await fetch(`${origin}/api/readiness/revision-notes`)).status).toBe(401);
    expect(
      (await fetch(`${origin}/api/readiness/revision-notes/operating-systems/pdf`)).status
    ).toBe(401);

    // Authenticated catalog check (via /api alias and /api/v1)
    const listRes = await fetch(`${origin}/api/readiness/revision-notes`, {
      headers: { 'x-test-user': aliceUserId },
    });
    expect(listRes.status).toBe(200);
    const listJson = await listRes.json();
    expect(listJson.data.subjects).toHaveLength(6);

    // Invalid slugs & bad disposition rejected
    expect(
      (
        await fetch(`${origin}/api/readiness/revision-notes/distributed-systems/pdf`, {
          headers: { 'x-test-user': aliceUserId },
        })
      ).status
    ).toBe(404);
    expect(
      (
        await fetch(`${origin}/api/readiness/revision-notes/bad!slug/pdf`, {
          headers: { 'x-test-user': aliceUserId },
        })
      ).status
    ).toBe(400);
    expect(
      (
        await fetch(
          `${origin}/api/readiness/revision-notes/operating-systems/pdf?disposition=malicious`,
          { headers: { 'x-test-user': aliceUserId } }
        )
      ).status
    ).toBe(400);

    // Inline preview stamped with DB user's email (ignoring spoofed ?email= param)
    const inlineRes = await fetch(
      `${origin}/api/readiness/revision-notes/operating-systems/pdf?disposition=inline&email=spoof@evil.com`,
      { headers: { 'x-test-user': aliceUserId } }
    );
    expect(inlineRes.status).toBe(200);
    expect(inlineRes.headers.get('content-type')).toMatch(/^application\/pdf/i);
    expect(inlineRes.headers.get('cache-control')).toBe('private, no-store');
    expect(inlineRes.headers.get('x-content-type-options')).toBe('nosniff');
    expect(inlineRes.headers.get('content-disposition')).toBe(
      'inline; filename="DevTrack-Operating-Systems-Revision-Notes.pdf"'
    );

    const inlineBuf = Buffer.from(await inlineRes.arrayBuffer());
    const parsedInline = await extractPdfTextAndInfo(inlineBuf);
    expect(parsedInline.text).toContain('alice.engineer@example.com');
    expect(parsedInline.text).not.toContain('spoof@evil.com');
    expect(parsedInline.text).not.toContain('YOUR_EMAIL_ID');

    // Attachment download disposition
    const dlRes = await fetch(
      `${origin}/api/v1/readiness/revision-notes/dbms-sql/pdf?disposition=attachment`,
      { headers: { 'x-test-user': aliceUserId } }
    );
    expect(dlRes.status).toBe(200);
    expect(dlRes.headers.get('content-disposition')).toBe(
      'attachment; filename="DevTrack-DBMS-and-SQL-Revision-Notes.pdf"'
    );

    // DSA handbook inline + attachment download with real user email stamping
    const dsaInlineRes = await fetch(
      `${origin}/api/readiness/revision-notes/dsa/pdf?disposition=inline`,
      { headers: { 'x-test-user': aliceUserId } }
    );
    expect(dsaInlineRes.status).toBe(200);
    expect(dsaInlineRes.headers.get('content-disposition')).toBe(
      'inline; filename="DevTrack-DSA-Revision-Notes.pdf"'
    );
    const dsaBuf = Buffer.from(await dsaInlineRes.arrayBuffer());
    const parsedDsa = await extractPdfTextAndInfo(dsaBuf);
    expect(parsedDsa.pages).toHaveLength(25);
    expect(parsedDsa.pages[0]?.text).toContain('alice.engineer@example.com');
    expect(parsedDsa.pages[24]?.text).toContain('alice.engineer@example.com');
    expect(parsedDsa.text).not.toContain('YOUR_EMAIL_ID');

    const dsaAttachmentRes = await fetch(
      `${origin}/api/readiness/revision-notes/dsa/pdf?disposition=attachment`,
      { headers: { 'x-test-user': aliceUserId } }
    );
    expect(dsaAttachmentRes.status).toBe(200);
    expect(dsaAttachmentRes.headers.get('content-disposition')).toBe(
      'attachment; filename="DevTrack-DSA-Revision-Notes.pdf"'
    );
  }, 30_000);
});
