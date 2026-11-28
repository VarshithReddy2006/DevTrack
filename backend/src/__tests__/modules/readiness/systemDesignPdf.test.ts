import express from 'express';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { errorHandler } from '../../../middleware/error.js';
import { SYSTEM_DESIGN_CATALOG } from '../../../modules/readiness/concepts/systemDesignCatalog.js';
import {
  findSystemDesignConcept,
  findSystemDesignModuleConcepts,
  generateSystemDesignConceptPdf,
  generateSystemDesignModulePdf,
  renderSystemDesignModuleHtml,
  renderSystemDesignTopicHtml,
} from '../../../modules/readiness/concepts/systemDesignPdf.service.js';
import { readinessRoutes } from '../../../modules/readiness/index.js';
import { mountApiRoutes } from '../../../routes/mount.js';

const pdfState = vi.hoisted(() => ({
  render: vi.fn(),
  lastHtml: '',
}));

vi.mock('../../../middleware/auth.js', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../../../middleware/auth.js')>()),
  authMiddleware: (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const id = req.get('x-test-user');
    if (!id) return res.sendStatus(401);
    Object.assign(req, { user: { id } });
    next();
  },
}));

vi.mock('puppeteer', () => ({
  default: {
    launch: async () => ({
      newPage: async () => ({
        setJavaScriptEnabled: async () => {},
        setRequestInterception: async () => {},
        on: () => {},
        setContent: async (html: string) => {
          pdfState.lastHtml = html;
        },
        pdf: pdfState.render,
        close: async () => {},
      }),
      close: async () => {},
    }),
  },
}));

let server: Server;
let origin: string;

beforeAll(async () => {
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

beforeEach(() => {
  pdfState.lastHtml = '';
  pdfState.render.mockReset();
});

afterAll(async () => {
  await new Promise<void>((resolve, reject) =>
    server.close((err) => (err ? reject(err) : resolve()))
  );
});

describe('System Design Watermarked PDF Engine & API Endpoints', () => {
  it('builds colorful DevTrack-watermarked HTML containing diagram SVG, YouTube links, and all Q&As', () => {
    const concept = findSystemDesignConcept('sd-caching-patterns');
    const html = renderSystemDesignTopicHtml(concept);

    expect(html).toContain('class="watermark-text">DevTrack</div>');
    expect(html).toContain('transform: rotate(-35deg)');
    expect(html).toContain('opacity: 0.06');
    expect(html).toContain('DevTrack · System Design Engineering Notes');
    expect(html).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(html).toContain('hero-banner');
    expect(html).toContain('Curated YouTube Channels');
    for (const yt of concept.youtubeLinks) {
      expect(html).toContain(yt.url);
    }
    for (const qa of concept.rapidQA) {
      expect(html).toContain(`Q${concept.rapidQA.indexOf(qa) + 1}`);
    }
    expect(html).not.toMatch(/<script/i);
  });

  it('builds module pack HTML containing every subtopic in sequence with unique SVG markers', () => {
    const modItems = findSystemDesignModuleConcepts('sd-mod-4');
    expect(modItems.length).toBeGreaterThanOrEqual(2);
    const html = renderSystemDesignModuleHtml(modItems);

    expect(html).toContain('Module 4: Caching &amp; Performance Optimization');
    expect(html).toContain('page-break');
    for (const item of modItems) {
      expect(html).toContain(`arr-${item.id}`);
    }
  });

  it('generates PDF buffers via renderer callback and names files cleanly', async () => {
    const mockRenderer = vi.fn(async (html: string) => {
      expect(html).toContain('DevTrack');
      return Buffer.from('%PDF-1.4\n%DevTrack\n');
    });

    const single = await generateSystemDesignConceptPdf('sd-api-protocols', mockRenderer);
    expect(single.filename).toBe('devtrack-sd-sd-api-protocols.pdf');
    expect(single.pdf.subarray(0, 5).toString()).toBe('%PDF-');

    const modPack = await generateSystemDesignModulePdf('sd-mod-1', mockRenderer);
    expect(modPack.filename).toBe('devtrack-sd-sd-mod-1.pdf');
    expect(modPack.pdf.subarray(0, 5).toString()).toBe('%PDF-');
  });

  it('serves authenticated PDF downloads over HTTP endpoints and validates inputs', async () => {
    pdfState.render.mockResolvedValueOnce(Buffer.from('%PDF-1.4\n%topic\n'));

    const unauth = await fetch(`${origin}/api/v1/readiness/concepts/system-design/sd-api-protocols/pdf`);
    expect(unauth.status).toBe(401);

    const badSlug = await fetch(`${origin}/api/v1/readiness/concepts/system-design/bad!slug/pdf`, {
      headers: { 'x-test-user': 'test-user-1' },
    });
    expect(badSlug.status).toBe(400);

    const missingTopic = await fetch(`${origin}/api/v1/readiness/concepts/system-design/missing-topic/pdf`, {
      headers: { 'x-test-user': 'test-user-1' },
    });
    expect(missingTopic.status).toBe(404);

    const okTopic = await fetch(`${origin}/api/v1/readiness/concepts/system-design/sd-api-protocols/pdf`, {
      headers: { 'x-test-user': 'test-user-1' },
    });
    expect(okTopic.status).toBe(200);
    expect(okTopic.headers.get('content-type')).toMatch(/^application\/pdf/i);
    expect(okTopic.headers.get('content-disposition')).toContain('devtrack-sd-sd-api-protocols.pdf');
    const topicBytes = Buffer.from(await okTopic.arrayBuffer());
    expect(topicBytes.subarray(0, 5).toString()).toBe('%PDF-');
    expect(pdfState.lastHtml).toContain('DevTrack');
    expect(pdfState.lastHtml).toContain('<svg');

    pdfState.render.mockResolvedValueOnce(Buffer.from('%PDF-1.4\n%module\n'));
    const okMod = await fetch(`${origin}/api/v1/readiness/concepts/system-design/module/sd-mod-7/pdf`, {
      headers: { 'x-test-user': 'test-user-1' },
    });
    expect(okMod.status).toBe(200);
    expect(okMod.headers.get('content-disposition')).toContain('devtrack-sd-sd-mod-7.pdf');
    expect(SYSTEM_DESIGN_CATALOG.some((c) => c.moduleId === 'sd-mod-7')).toBe(true);
  });
});
