import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib';
import {
  buildWatermarkContext,
  type PdfWatermarkContext,
} from '../concepts/conceptPdf.service.js';
import {
  findRevisionSubject,
  type RevisionSubjectSlug,
} from './revisionNotesCatalog.js';

const basePdfCache = new Map<RevisionSubjectSlug, Uint8Array>();

function resolveRevisionAssetsDir(): string {
  const candidates = [
    path.resolve(process.cwd(), 'assets/revision-notes'),
    path.resolve(process.cwd(), 'backend/assets/revision-notes'),
    fileURLToPath(new URL('../../../../assets/revision-notes', import.meta.url)),
    fileURLToPath(new URL('../../../assets/revision-notes', import.meta.url)),
  ];

  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, 'oops-lld.pdf'))) {
      return dir;
    }
  }
  return candidates[0]!;
}

function getBasePdfBytes(slug: RevisionSubjectSlug, assetFilename: string): Uint8Array {
  const cached = basePdfCache.get(slug);
  if (cached) return cached;

  const filePath = path.join(resolveRevisionAssetsDir(), assetFilename);
  if (!fs.existsSync(filePath)) {
    throw new Error(`Revision PDF asset not found for "${slug}" at ${filePath}`);
  }
  const bytes = new Uint8Array(fs.readFileSync(filePath));
  basePdfCache.set(slug, bytes);
  return bytes;
}

/**
 * Normalizes and constrains user email strings to printable WinAnsi characters supported
 * by PDF StandardFonts without throwing encoding errors or permitting control injection.
 */
export function sanitizeWatermarkEmail(email: string, userId: string): string {
  const fallback = `user-${userId}@devtrack.local`;
  const raw = (email || fallback).trim();
  const asciiSafe = raw
    .replace(/[\u0000-\u001f\u007f-\u009f]/g, '')
    .replace(/[^\u0020-\u00ff]/g, '?')
    .slice(0, 110);
  return asciiSafe || fallback;
}

export async function generateStampedRevisionPdf(params: {
  slug: RevisionSubjectSlug;
  userId: string;
  email: string;
  now?: Date;
}): Promise<{
  filename: string;
  pdf: Buffer;
  watermark: PdfWatermarkContext;
}> {
  const subject = findRevisionSubject(params.slug);
  const safeEmail = sanitizeWatermarkEmail(params.email, params.userId);
  const watermark = buildWatermarkContext({
    userId: params.userId,
    email: safeEmail,
    resourceId: `revision-notes:${subject.slug}`,
    now: params.now,
  });

  const baseBytes = getBasePdfBytes(subject.slug, subject.assetFilename);
  const pdfDoc = await PDFDocument.load(baseBytes);
  const helvetica = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const helveticaBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);

  const slate = rgb(0.392, 0.455, 0.545); // #64748B
  const watermarkText = `DevTrack · Licensed to ${safeEmail}`;
  const footerText = `Issued to: ${safeEmail} · ID ${watermark.traceHash}`;

  const diagonalXs = [72, 318];
  const diagonalYs = [170, 425, 680];

  for (const page of pdfDoc.getPages()) {
    const { width, height } = page.getSize();
    const scaleX = width / 595;
    const scaleY = height / 842;

    // 1) Faint sparse tiled diagonal watermark grid (~-24deg, opacity 0.06)
    for (const bx of diagonalXs) {
      for (const by of diagonalYs) {
        page.drawText(watermarkText, {
          x: bx * scaleX,
          y: by * scaleY,
          size: 9,
          font: helveticaBold,
          color: slate,
          opacity: 0.06,
          rotate: degrees(-24),
        });
      }
    }

    // 2) Crisp bottom-left running footer placed below y=33.4..34.2 base footer with zero overlap
    page.drawText(footerText, {
      x: 45,
      y: 17,
      size: 7.4,
      font: helvetica,
      color: slate,
      opacity: 0.92,
    });
  }

  // 3) PDF metadata traceability
  pdfDoc.setTitle(`DevTrack — ${subject.title}`);
  pdfDoc.setAuthor('DevTrack');
  pdfDoc.setSubject(`Licensed to ${safeEmail}`);
  pdfDoc.setKeywords([`${safeEmail} · ${watermark.traceHash}`, 'DevTrack', subject.slug]);
  pdfDoc.setProducer('DevTrack Revision Notes Stamping Engine');

  const stampedBytes = await pdfDoc.save();
  return {
    filename: subject.downloadFilename,
    pdf: Buffer.from(stampedBytes),
    watermark,
  };
}
