import { createRequire } from 'node:module';
import { expect, it, vi } from 'vitest';

const require = createRequire(import.meta.url);

import {
  generateConceptPdf,
  renderSvgToPngBuffer,
  type TypstPdfRenderer,
} from '../../../modules/readiness/concepts/conceptPdf.service.js';

it('reuses cached PNG renders for identical sanitized SVG', async () => {
  const resvgModule = require('@resvg/resvg-js') as {
    Resvg: new (svg: string, options: unknown) => { render: () => { asPng: () => Uint8Array } };
  };
  const originalResvg = resvgModule.Resvg;
  let renderCalls = 0;
  resvgModule.Resvg = class {
    constructor(_svg: string, _options: unknown) {}
    render() {
      renderCalls += 1;
      return { asPng: () => Buffer.from('fake-png') };
    }
  };

  try {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" data-cache-test="pdf-cache"><rect width="10" height="10" /></svg>';
    const first = await renderSvgToPngBuffer(svg);
    const second = await renderSvgToPngBuffer(svg);

    expect(first).toEqual(Buffer.from('fake-png'));
    expect(second).toEqual(first);
    expect(second).not.toBe(first);
    expect(renderCalls).toBe(1);
  } finally {
    resvgModule.Resvg = originalResvg;
  }
});

it('rejects PDF generations over the concurrency limit and releases slots after completion', async () => {
  const pending: Array<(pdf: Buffer) => void> = [];
  const renderer: TypstPdfRenderer = () => new Promise((resolve) => pending.push(resolve));
  const user = { userId: 'pdf-concurrency-test', email: 'pdf@example.test' };
  const first = generateConceptPdf('cs-concepts', 'cs-dbms-sql-window-cte', user, renderer);
  const second = generateConceptPdf('cs-concepts', 'cs-dbms-sql-window-cte', user, renderer);

  await vi.waitFor(() => expect(pending).toHaveLength(2));

  await expect(
    generateConceptPdf('cs-concepts', 'cs-dbms-sql-window-cte', user, renderer)
  ).rejects.toMatchObject({ status: 503, code: 'PDF_GENERATION_BUSY' });

  pending.forEach((resolve) => resolve(Buffer.from('%PDF-test')));
  await Promise.all([first, second]);
  await expect(
    generateConceptPdf('cs-concepts', 'cs-dbms-sql-window-cte', user, async () => Buffer.from('%PDF-test'))
  ).resolves.toMatchObject({ filename: 'devtrack-cs-cs-dbms-sql-window-cte.pdf' });
});
