import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { pathToFileURL } from 'node:url';
import {
  PDFArray,
  PDFDocument,
  PDFName,
  PDFRawStream,
  PDFRef,
  StandardFonts,
  rgb,
} from 'pdf-lib';

export interface RevisionSourceMapping {
  slug: 'oops-lld' | 'operating-systems' | 'dbms-sql' | 'computer-networks' | 'system-design' | 'dsa';
  sourceFilename: string;
  baseFilename: string;
  title: string;
}

export const REVISION_SOURCE_MAPPINGS: RevisionSourceMapping[] = [
  {
    slug: 'oops-lld',
    sourceFilename: 'DevTrack-OOPs-and-LLD-Revision-Notes-v2.pdf',
    baseFilename: 'oops-lld.pdf',
    title: 'OOPs & Low-Level Design Revision Notes',
  },
  {
    slug: 'operating-systems',
    sourceFilename: 'DevTrack-Operating-Systems-Revision-Notes.pdf',
    baseFilename: 'operating-systems.pdf',
    title: 'Operating Systems Revision Notes',
  },
  {
    slug: 'dbms-sql',
    sourceFilename: 'DevTrack-DBMS-and-SQL-Revision-Notes.pdf',
    baseFilename: 'dbms-sql.pdf',
    title: 'DBMS & Practical SQL Revision Notes',
  },
  {
    slug: 'computer-networks',
    sourceFilename: 'DevTrack-Computer-Networks-Revision-Notes.pdf',
    baseFilename: 'computer-networks.pdf',
    title: 'Computer Networks Revision Notes',
  },
  {
    slug: 'system-design',
    sourceFilename: 'DevTrack-System-Design-Revision-Notes.pdf',
    baseFilename: 'system-design.pdf',
    title: 'System Design Revision Notes',
  },
  {
    slug: 'dsa',
    sourceFilename: 'DevTrack-DSA-Revision-Notes.pdf',
    baseFilename: 'dsa.pdf',
    title: 'Data Structures & Algorithms Revision Notes',
  },
];

const DEFAULT_SOURCE_DIR = 'C:/VARSHITHREDDY/projects/Varshith_Portfolio';

function resolveBackendAssetsDir(): string {
  const cwdAssets = path.resolve(process.cwd(), 'assets/revision-notes');
  if (fs.existsSync(path.resolve(process.cwd(), 'src/scripts'))) {
    return cwdAssets;
  }
  return path.resolve(process.cwd(), 'backend/assets/revision-notes');
}

/**
 * Strips static `<YOUR_EMAIL_ID>` placeholders from Chromium/Skia PDF streams:
 * 1) Tiled diagonal Form XObjects rendering `DevTrack · Licensed to <YOUR_EMAIL_ID>`
 * 2) Running bottom-left footer suffix ` · Issued to: <YOUR_EMAIL_ID>`
 * 3) Page-1 monospace pill `<YOUR_EMAIL_ID>` (replaced cleanly with `DevTrack Member`)
 */
function sanitizeSkiaContentStream(rawStreamText: string): {
  cleaned: string;
  pillCoords: Array<{ tmX: number; tmY: number }>;
} {
  const pillCoords: Array<{ tmX: number; tmY: number }> = [];

  // 1) Remove ` · Issued to: <YOUR_EMAIL_ID>` tail from bottom-left running footer at y=1078
  let cleaned = rawStreamText.replace(
    /BT\s*\r?\n\/F\d+[^\r\n]*\r?\n1 0 0 -1 60 1078 Tm[\s\S]*?\r?\nET/g,
    (block) => {
      if (!block.includes('001F') || !block.includes('0021')) return block;
      const lastDotIdx = block.lastIndexOf('<00C3>');
      if (lastDotIdx === -1) return block;
      const lineStart = block.lastIndexOf('\n', lastDotIdx);
      const cutAt = lineStart === -1 ? lastDotIdx : lineStart;
      return `${block.slice(0, cutAt)}\nET`;
    }
  );

  // 2) Replace Page-1 monospace `<YOUR_EMAIL_ID>` pill (`<02B3> ... <02B4>`) cleanly
  cleaned = cleaned.replace(
    /BT\s*\r?\n\/F\d+[^\r\n]*\r?\n1 0 0 -1 ([\d.]+) ([\d.]+) Tm\s*\r?\n<02B3>[\s\S]*?<02B4>[\s\S]*?\r?\nET/g,
    (_full, xStr: string, yStr: string) => {
      const tmX = Number(xStr);
      const tmY = Number(yStr);
      if (Number.isFinite(tmX) && Number.isFinite(tmY)) {
        pillCoords.push({ tmX, tmY });
      }
      return '';
    }
  );

  // 3) Remove individual WinAnsi `<YOUR_EMAIL_ID>` BT..ET text blocks safely (ASCII or hex-encoded)
  const yourEmailHex = '594F55525F454D41494C5F4944';
  cleaned = cleaned.replace(/\bBT\b[\s\S]*?\bET\b/g, (block) => {
    if (block.includes('YOUR_EMAIL_ID')) return '';
    const hexTokens = block.match(/<[0-9A-Fa-f\s]+>/g);
    if (hexTokens?.some((h) => h.replace(/\s+/g, '').toUpperCase().includes(yourEmailHex))) {
      return '';
    }
    return block;
  });

  return { cleaned, pillCoords };
}

function isWatermarkXObjectStream(decompressed: string): boolean {
  if (
    decompressed.includes('YOUR_EMAIL_ID') ||
    decompressed.toUpperCase().includes('594F55525F454D41494C5F4944')
  ) {
    return true;
  }
  return (
    decompressed.includes('<001F>') &&
    decompressed.includes('<0021>') &&
    decompressed.includes('00C3') &&
    (decompressed.includes('003C') || decompressed.includes('0042'))
  );
}

function getStreamBytes(rawStream: PDFRawStream): { text: string; isFlate: boolean } {
  const filter = rawStream.dict.get(PDFName.of('Filter'));
  const isFlate =
    filter?.toString() === '/FlateDecode' ||
    (filter instanceof PDFArray &&
      filter.asArray().some((item) => item.toString() === '/FlateDecode'));

  if (isFlate) {
    return { text: zlib.inflateSync(rawStream.contents).toString('latin1'), isFlate: true };
  }
  return { text: Buffer.from(rawStream.contents).toString('latin1'), isFlate: false };
}

function writeStreamBytes(rawStream: PDFRawStream, updatedText: string, isFlate: boolean): void {
  const rawBuf = Buffer.from(updatedText, 'latin1');
  const nextBytes = isFlate ? zlib.deflateSync(rawBuf) : rawBuf;
  (rawStream as unknown as { contents: Uint8Array }).contents = new Uint8Array(nextBytes);
  rawStream.dict.set(PDFName.of('Length'), rawStream.dict.context.obj(nextBytes.length));
}

async function verifyNoEmailPlaceholder(pdfBytes: Uint8Array, label: string): Promise<number> {
  const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
  const task = pdfjsLib.getDocument({ data: new Uint8Array(pdfBytes), verbosity: 0 });
  const pdf = await task.promise;
  let linkCount = 0;
  try {
    for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
      const page = await pdf.getPage(pageNo);
      const tc = await page.getTextContent();
      const pageText = tc.items.map((it: any) => String(it.str ?? '')).join(' ');
      if (/YOUR_EMAIL_ID/i.test(pageText)) {
        throw new Error(`Leftover YOUR_EMAIL_ID found in ${label} page ${pageNo}`);
      }
      const annots = await page.getAnnotations();
      linkCount += annots.filter((a: any) => Boolean(a.url)).length;
    }
    return pdf.numPages;
  } finally {
    await pdf.destroy();
  }
}

export async function prepareRevisionBasePdfs(
  sourceDir: string = DEFAULT_SOURCE_DIR,
  outputDir: string = resolveBackendAssetsDir()
): Promise<Array<{ slug: string; pages: number; linksVerified: number; outputPath: string }>> {
  fs.mkdirSync(outputDir, { recursive: true });
  const results: Array<{ slug: string; pages: number; linksVerified: number; outputPath: string }> =
    [];

  for (const mapping of REVISION_SOURCE_MAPPINGS) {
    const srcPath = path.join(sourceDir, mapping.sourceFilename);
    if (!fs.existsSync(srcPath)) {
      throw new Error(`Missing source PDF: ${srcPath}`);
    }

    const srcBytes = fs.readFileSync(srcPath);
    const pdfDoc = await PDFDocument.load(srcBytes);
    const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);

    const cleanedXObjects = new Set<string>();
    const pages = pdfDoc.getPages();

    for (const page of pages) {
      const { height: pageHeight } = page.getSize();

      // Clean watermark Form XObjects attached to page resources
      const resources = page.node.Resources();
      const xObjectEntry = resources?.get(PDFName.of('XObject'));
      const xObjectDict = xObjectEntry ? pdfDoc.context.lookup(xObjectEntry) : null;
      if (xObjectDict && 'entries' in xObjectDict && typeof xObjectDict.entries === 'function') {
        for (const [, ref] of xObjectDict.entries()) {
          if (ref instanceof PDFRef) {
            const refTag = ref.toString();
            if (cleanedXObjects.has(refTag)) continue;
            cleanedXObjects.add(refTag);
            const xObj = pdfDoc.context.lookup(ref);
            if (xObj instanceof PDFRawStream) {
              const { text, isFlate } = getStreamBytes(xObj);
              if (isWatermarkXObjectStream(text)) {
                writeStreamBytes(xObj, 'q\nQ\n', isFlate);
              }
            }
          }
        }
      }

      // Clean page content streams
      const contentsEntry = page.node.get(PDFName.of('Contents'));
      const refs: PDFRef[] = [];
      if (contentsEntry instanceof PDFRef) {
        refs.push(contentsEntry);
      } else if (contentsEntry instanceof PDFArray) {
        for (const item of contentsEntry.asArray()) {
          if (item instanceof PDFRef) refs.push(item);
        }
      }

      const pagePills: Array<{ tmX: number; tmY: number }> = [];
      for (const ref of refs) {
        const obj = pdfDoc.context.lookup(ref);
        if (obj instanceof PDFRawStream) {
          const { text, isFlate } = getStreamBytes(obj);
          const { cleaned, pillCoords } = sanitizeSkiaContentStream(text);
          if (cleaned !== text) {
            writeStreamBytes(obj, cleaned, isFlate);
          }
          pagePills.push(...pillCoords);
        }
      }

      // Replace removed Page-1 `<YOUR_EMAIL_ID>` pill cleanly with neutral text
      for (const pill of pagePills) {
        page.drawText('Verified User', {
          x: 0.24 * pill.tmX + 1.5,
          y: pageHeight - 0.24 * pill.tmY,
          size: 7.4,
          font: helvetica,
          color: rgb(0.1176, 0.1608, 0.2314),
        });
      }
    }

    // Clear any leftover static metadata
    pdfDoc.setTitle(`DevTrack — ${mapping.title}`);
    pdfDoc.setAuthor('DevTrack');
    pdfDoc.setSubject(mapping.title);
    pdfDoc.setKeywords(['DevTrack', 'Revision Notes', mapping.slug]);

    const cleanBytes = await pdfDoc.save();
    const verifiedPages = await verifyNoEmailPlaceholder(cleanBytes, mapping.baseFilename);

    // Count preserved link annotations via pdfjs
    const pdfjsLib = await import('pdfjs-dist/legacy/build/pdf.mjs');
    const verifyDoc = await pdfjsLib.getDocument({
      data: new Uint8Array(cleanBytes),
      verbosity: 0,
    }).promise;
    let linksVerified = 0;
    for (let i = 1; i <= verifyDoc.numPages; i++) {
      const p = await verifyDoc.getPage(i);
      const annots = await p.getAnnotations();
      linksVerified += annots.filter((a: any) => Boolean(a.url)).length;
    }
    await verifyDoc.destroy();

    const outPath = path.join(outputDir, mapping.baseFilename);
    fs.writeFileSync(outPath, cleanBytes);
    results.push({
      slug: mapping.slug,
      pages: verifiedPages,
      linksVerified,
      outputPath: outPath,
    });
  }

  return results;
}

const isEntrypoint =
  typeof process.argv[1] === 'string' &&
  import.meta.url === pathToFileURL(path.resolve(process.argv[1])).href;

if (isEntrypoint) {
  prepareRevisionBasePdfs()
    .then((rows) => {
      console.log('Prepared clean base revision PDFs:');
      for (const row of rows) {
        console.log(
          `  - ${row.slug}: ${row.pages} pages, ${row.linksVerified} links intact -> ${row.outputPath}`
        );
      }
    })
    .catch((err) => {
      console.error('Failed preparing revision base PDFs:', err);
      process.exit(1);
    });
}
