import { escapeHtml, renderExportPdf } from '../../resume/export/renderExportPdf.js';
import type { SystemDesignConceptDefinition } from './concepts.types.js';
import { ConceptsError } from './concepts.service.js';
import { SYSTEM_DESIGN_CATALOG } from './systemDesignCatalog.js';

export type PdfRenderer = (html: string) => Promise<Buffer>;

const LEVEL_STYLES: Record<SystemDesignConceptDefinition['level'], { label: string; bg: string; color: string }> = {
  beginner: { label: 'Beginner', bg: '#ecfdf5', color: '#047857' },
  intermediate: { label: 'Intermediate', bg: '#eef2ff', color: '#4338ca' },
  advanced: { label: 'Advanced', bg: '#f5f3ff', color: '#6d28d9' },
  'case-study': { label: 'Case Study', bg: '#fffbeb', color: '#b45309' },
};

const e = (value: string | number | null | undefined): string => escapeHtml(String(value ?? ''));

function sanitizeExternalUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return 'https://www.youtube.com';
}

function sanitizeInlineSvg(svg: string): string {
  const trimmed = svg.trim();
  if (!trimmed.startsWith('<svg')) return '';
  return trimmed
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<foreignObject\b[^>]*>[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/\son[a-z]+\s*=\s*(['"]).*?\1/gi, '');
}

function renderWatermarkGrid(): string {
  const stamps = Array.from({ length: 12 }, () => '<div class="watermark-text">DevTrack</div>').join('');
  return `<div class="watermark-layer" aria-hidden="true">${stamps}</div>`;
}

function renderTopicSection(concept: SystemDesignConceptDefinition, pageBreakBefore: boolean): string {
  const lvl = LEVEL_STYLES[concept.level];
  const safeSvg = sanitizeInlineSvg(concept.diagramSvg || '');

  const flowHtml = concept.architectureFlow
    .map(
      (step, idx) =>
        `<div class="flow-step"><span class="flow-num">${idx + 1}</span><span>${e(step)}</span></div>`
    )
    .join('');

  const studyHtml = `
    <div class="notes-grid">
      <div class="note-card note-indigo">
        <div class="note-title">Core Deep Dive</div>
        <ul>${concept.studyNotes.coreDeepDive.map((item) => `<li>${e(item)}</li>`).join('')}</ul>
      </div>
      <div class="note-card note-teal">
        <div class="note-title">Capacity &amp; Scale Math</div>
        <ul>${concept.studyNotes.capacityAndScale.map((item) => `<li>${e(item)}</li>`).join('')}</ul>
      </div>
      <div class="note-card note-rose">
        <div class="note-title">Failure Modes &amp; Mitigations</div>
        <ul>${concept.studyNotes.failureModes.map((item) => `<li>${e(item)}</li>`).join('')}</ul>
      </div>
    </div>`;

  const tradeOffHtml =
    concept.tradeOffs.length > 0
      ? `<div class="section">
          <div class="section-heading">Trade-Off Comparison Matrix</div>
          <div class="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Pattern / Option</th>
                  <th>When to Use</th>
                  <th>When to Avoid</th>
                  <th>Alternative</th>
                </tr>
              </thead>
              <tbody>
                ${concept.tradeOffs
                  .map(
                    (row) => `<tr>
                      <td class="td-topic">${e(row.topic)}</td>
                      <td class="td-use">${e(row.whenToUse)}</td>
                      <td class="td-avoid">${e(row.whenToAvoid)}</td>
                      <td class="td-alt">${e(row.alternative || '—')}</td>
                    </tr>`
                  )
                  .join('')}
              </tbody>
            </table>
          </div>
        </div>`
      : '';

  const benchmarkHtml =
    concept.scaleBenchmarks.length > 0
      ? `<div class="section">
          <div class="section-heading">Scale &amp; Performance Benchmarks</div>
          <div class="bench-grid">
            ${concept.scaleBenchmarks
              .map(
                (b) => `<div class="bench-card">
                  <div class="bench-label">${e(b.label)}</div>
                  <div class="bench-val">${e(b.value)}</div>
                  ${b.note ? `<div class="bench-note">${e(b.note)}</div>` : ''}
                </div>`
              )
              .join('')}
          </div>
        </div>`
      : '';

  const youtubeHtml =
    concept.youtubeLinks.length > 0
      ? `<div class="section yt-box">
          <div class="section-heading">Curated YouTube Channels &amp; Deep-Dive Talks</div>
          <div class="yt-grid">
            ${concept.youtubeLinks
              .map((yt) => {
                const href = e(sanitizeExternalUrl(yt.url));
                return `<div class="yt-item">
                  <span class="yt-channel">${e(yt.channel)}</span>
                  <a class="yt-link" href="${href}">${e(yt.title)}</a>
                  ${yt.focus ? `<div class="yt-focus">${e(yt.focus)}</div>` : ''}
                </div>`;
              })
              .join('')}
          </div>
        </div>`
      : '';

  const qaHtml = `<div class="section">
    <div class="section-heading">Interview Questions &amp; Model Answers (${concept.rapidQA.length})</div>
    <div class="qa-list">
      ${concept.rapidQA
        .map(
          (qa, idx) => `<div class="qa-card">
            <div class="qa-q"><span class="qa-num">Q${idx + 1}</span><span>${e(qa.question)}</span></div>
            <div class="qa-a"><strong>Answer:</strong> ${e(qa.answer)}</div>
          </div>`
        )
        .join('')}
    </div>
  </div>`;

  return `<article class="${pageBreakBefore ? 'page-break' : ''}">
    <header class="hero-banner">
      <div class="hero-meta">
        <span class="module-pill">${e(concept.moduleTitle)}</span>
        <span class="level-pill" style="background:${lvl.bg};color:${lvl.color};">${e(lvl.label)}</span>
        <span class="time-pill">~${e(concept.estimatedMinutes)} min study</span>
      </div>
      <h1>${e(concept.moduleOrder)}.${e(concept.subtopicOrder)} ${e(concept.title)}</h1>
      <p class="hero-sub">${e(concept.subtitle)}</p>
    </header>

    <div class="summary-callout">
      <div class="summary-label">Executive Summary &amp; Key Takeaway</div>
      <p>${e(concept.summary)}</p>
    </div>

    ${
      safeSvg
        ? `<div class="section diagram-card">
            <div class="section-heading">Architecture Blueprint</div>
            <div class="diagram-inner">${safeSvg}</div>
          </div>`
        : ''
    }

    <div class="section">
      <div class="section-heading">Structured Study Notes</div>
      ${studyHtml}
    </div>

    <div class="section">
      <div class="section-heading">End-to-End Request &amp; Architecture Flow</div>
      <div class="flow-list">${flowHtml}</div>
    </div>

    ${tradeOffHtml}
    ${benchmarkHtml}
    ${youtubeHtml}
    ${qaHtml}

    <div class="practice-box">
      <div class="practice-label">Whiteboard Design Drill</div>
      <p>${e(concept.practicePrompt)}</p>
    </div>
  </article>`;
}

function wrapDocument(title: string, bodyHtml: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <title>${e(title)}</title>
  <style>
    @page {
      size: A4;
      margin: 13mm 12mm 17mm 12mm;
      @bottom-left {
        content: "DevTrack · System Design Engineering Notes";
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 8pt;
        font-weight: 600;
        color: #64748b;
        border-top: 1px solid #cbd5e1;
        padding-top: 4px;
      }
      @bottom-right {
        content: "Page " counter(page) " of " counter(pages);
        font-family: 'Segoe UI', Arial, sans-serif;
        font-size: 8pt;
        font-weight: 700;
        color: #4f46e5;
        border-top: 1px solid #cbd5e1;
        padding-top: 4px;
      }
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: 'Segoe UI', Inter, Helvetica, Arial, sans-serif;
      color: #0f172a;
      font-size: 9.5pt;
      line-height: 1.48;
      background: #ffffff;
    }
    .watermark-layer {
      position: fixed;
      inset: 0;
      pointer-events: none;
      z-index: 0;
      overflow: hidden;
      opacity: 0.06;
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      grid-template-rows: repeat(4, 1fr);
      align-items: center;
      justify-items: center;
    }
    .watermark-text {
      transform: rotate(-35deg);
      font-size: 28pt;
      font-weight: 900;
      letter-spacing: 0.08em;
      color: #4338ca;
      white-space: nowrap;
      user-select: none;
    }
    .content-layer {
      position: relative;
      z-index: 1;
    }
    .page-break { page-break-before: always; break-before: page; }
    .module-cover {
      border-radius: 14px;
      padding: 18px 20px;
      margin-bottom: 14px;
      background: linear-gradient(135deg, #312e81 0%, #4f46e5 55%, #0d9488 100%);
      color: #ffffff;
    }
    .module-cover-kicker { font-size: 8pt; text-transform: uppercase; letter-spacing: 0.1em; opacity: 0.85; font-weight: 700; }
    .module-cover h2 { margin: 4px 0 6px; font-size: 16pt; line-height: 1.2; }
    .module-cover p { margin: 0; font-size: 9pt; opacity: 0.92; }
    .hero-banner {
      border-radius: 14px;
      padding: 16px 18px;
      background: linear-gradient(135deg, #4338ca 0%, #6d28d9 52%, #0d9488 100%);
      color: #ffffff;
      margin-bottom: 12px;
      break-inside: avoid;
    }
    .hero-meta { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: 7px; }
    .module-pill {
      background: rgba(255, 255, 255, 0.18);
      border: 1px solid rgba(255, 255, 255, 0.28);
      border-radius: 999px;
      padding: 2px 9px;
      font-size: 7.5pt;
      font-weight: 700;
      letter-spacing: 0.03em;
    }
    .level-pill {
      border-radius: 999px;
      padding: 2px 8px;
      font-size: 7.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.04em;
    }
    .time-pill {
      font-size: 8pt;
      font-weight: 600;
      opacity: 0.92;
      margin-left: auto;
    }
    .hero-banner h1 { margin: 0 0 4px; font-size: 15.5pt; line-height: 1.22; letter-spacing: -0.01em; }
    .hero-sub { margin: 0; font-size: 9pt; opacity: 0.9; }
    .summary-callout {
      border-left: 4px solid #4f46e5;
      background: #eef2ff;
      border-radius: 0 10px 10px 0;
      padding: 9px 12px;
      margin-bottom: 12px;
      break-inside: avoid;
    }
    .summary-label { font-size: 7.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.07em; color: #4338ca; margin-bottom: 2px; }
    .summary-callout p { margin: 0; font-size: 9.2pt; color: #1e1b4b; font-weight: 500; }
    .section { margin-bottom: 12px; }
    .section-heading {
      font-size: 8.5pt;
      font-weight: 800;
      text-transform: uppercase;
      letter-spacing: 0.07em;
      color: #334155;
      border-bottom: 1.5px solid #e2e8f0;
      padding-bottom: 3px;
      margin-bottom: 7px;
    }
    .diagram-card {
      border: 1.2px solid #cbd5e1;
      border-radius: 12px;
      padding: 9px 10px;
      background: #f8fafc;
      break-inside: avoid;
    }
    .diagram-inner { width: 100%; overflow: hidden; }
    .notes-grid { display: grid; grid-template-columns: 1fr; gap: 7px; }
    .note-card { border-radius: 10px; padding: 8px 11px; border: 1px solid #e2e8f0; break-inside: avoid; }
    .note-card ul { margin: 4px 0 0; padding-left: 15px; }
    .note-card li { margin-bottom: 3px; font-size: 8.8pt; color: #1e293b; }
    .note-title { font-size: 8pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; }
    .note-indigo { background: #eef2ff; border-color: #c7d2fe; }
    .note-indigo .note-title { color: #3730a3; }
    .note-teal { background: #f0fdfa; border-color: #99f6e4; }
    .note-teal .note-title { color: #0f766e; }
    .note-rose { background: #fff1f2; border-color: #fecdd3; }
    .note-rose .note-title { color: #be123c; }
    .flow-list { display: flex; flex-direction: column; gap: 5px; }
    .flow-step {
      display: flex;
      gap: 8px;
      align-items: flex-start;
      background: #f8fafc;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 6px 9px;
      font-size: 8.8pt;
      break-inside: avoid;
    }
    .flow-num {
      width: 17px;
      height: 17px;
      border-radius: 999px;
      background: #4f46e5;
      color: #ffffff;
      font-size: 7.5pt;
      font-weight: 800;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
      margin-top: 1px;
    }
    .table-wrap { border: 1px solid #cbd5e1; border-radius: 10px; overflow: hidden; break-inside: avoid; }
    table { width: 100%; border-collapse: collapse; font-size: 8.4pt; }
    th { background: #f1f5f9; color: #475569; text-align: left; padding: 6px 8px; font-size: 7.5pt; text-transform: uppercase; letter-spacing: 0.05em; border-bottom: 1px solid #cbd5e1; }
    td { padding: 6px 8px; border-bottom: 1px solid #f1f5f9; vertical-align: top; }
    .td-topic { font-weight: 700; color: #0f172a; }
    .td-use { background: #ecfdf5; color: #065f46; }
    .td-avoid { background: #fff1f2; color: #9f1239; }
    .td-alt { background: #f8fafc; color: #334155; }
    .bench-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 7px; }
    .bench-card { border: 1px solid #fde68a; background: #fffbeb; border-radius: 9px; padding: 7px 9px; break-inside: avoid; }
    .bench-label { font-size: 7pt; font-weight: 800; text-transform: uppercase; color: #92400e; letter-spacing: 0.04em; }
    .bench-val { font-size: 10.5pt; font-weight: 900; color: #451a03; margin: 2px 0; }
    .bench-note { font-size: 7.8pt; color: #78350f; line-height: 1.3; }
    .yt-box { border: 1px solid #fbcfe8; background: #fdf2f8; border-radius: 10px; padding: 9px 11px; break-inside: avoid; }
    .yt-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 7px; }
    .yt-item { background: #ffffff; border: 1px solid #f9a8d4; border-radius: 8px; padding: 6px 8px; }
    .yt-channel { display: inline-block; font-size: 7pt; font-weight: 800; text-transform: uppercase; background: #be185d; color: #ffffff; border-radius: 4px; padding: 1px 6px; margin-bottom: 3px; }
    .yt-link { display: block; font-size: 8.6pt; font-weight: 700; color: #4338ca; text-decoration: underline; }
    .yt-focus { font-size: 7.7pt; color: #475569; margin-top: 2px; }
    .qa-list { display: flex; flex-direction: column; gap: 7px; }
    .qa-card {
      border: 1px solid #c7d2fe;
      border-radius: 10px;
      padding: 8px 10px;
      background: #f8fafc;
      break-inside: avoid;
      page-break-inside: avoid;
    }
    .qa-q { display: flex; align-items: flex-start; gap: 6px; font-weight: 700; font-size: 9pt; color: #0f172a; margin-bottom: 4px; }
    .qa-num {
      background: #4f46e5;
      color: #ffffff;
      border-radius: 5px;
      padding: 1px 6px;
      font-size: 7.5pt;
      font-weight: 800;
      flex-shrink: 0;
    }
    .qa-a {
      background: #ffffff;
      border-left: 3px solid #10b981;
      border-radius: 4px;
      padding: 5px 8px;
      font-size: 8.6pt;
      color: #1e293b;
    }
    .practice-box {
      border: 1px solid #a5b4fc;
      background: #eef2ff;
      border-radius: 10px;
      padding: 8px 11px;
      break-inside: avoid;
    }
    .practice-label { font-size: 7.5pt; font-weight: 800; text-transform: uppercase; letter-spacing: 0.06em; color: #4338ca; margin-bottom: 2px; }
    .practice-box p { margin: 0; font-size: 8.8pt; color: #1e1b4b; font-weight: 600; }
  </style>
</head>
<body>
  ${renderWatermarkGrid()}
  <main class="content-layer">
    ${bodyHtml}
  </main>
</body>
</html>`;
}

export function renderSystemDesignTopicHtml(concept: SystemDesignConceptDefinition): string {
  return wrapDocument(`DevTrack System Design — ${concept.title}`, renderTopicSection(concept, false));
}

export function renderSystemDesignModuleHtml(concepts: SystemDesignConceptDefinition[]): string {
  if (concepts.length === 0) {
    throw new ConceptsError('No concepts found in module', 404, 'MODULE_NOT_FOUND');
  }
  const ordered = [...concepts].sort((a, b) => a.subtopicOrder - b.subtopicOrder);
  const first = ordered[0]!;
  const cover = `<div class="module-cover">
    <div class="module-cover-kicker">DevTrack · Complete System Design Module Pack</div>
    <h2>${e(first.moduleTitle)}</h2>
    <p>Contains ${ordered.length} illustrated architecture topics, trade-off tables, YouTube references, and ${ordered.reduce((acc, c) => acc + c.rapidQA.length, 0)} interview Q&amp;As.</p>
  </div>`;
  const sections = ordered.map((c, idx) => renderTopicSection(c, idx > 0)).join('');
  return wrapDocument(`DevTrack System Design — ${first.moduleTitle}`, `${cover}${sections}`);
}

export function findSystemDesignConcept(conceptId: string): SystemDesignConceptDefinition {
  const concept = SYSTEM_DESIGN_CATALOG.find((item) => item.id === conceptId);
  if (!concept) {
    throw new ConceptsError(`Unknown system-design concept "${conceptId}"`, 404, 'CONCEPT_NOT_FOUND');
  }
  return concept;
}

export function findSystemDesignModuleConcepts(moduleId: string): SystemDesignConceptDefinition[] {
  const items = SYSTEM_DESIGN_CATALOG.filter((item) => item.moduleId === moduleId);
  if (items.length === 0) {
    throw new ConceptsError(`Unknown system-design module "${moduleId}"`, 404, 'MODULE_NOT_FOUND');
  }
  return items;
}

export async function generateSystemDesignConceptPdf(
  conceptId: string,
  renderer: PdfRenderer = renderExportPdf
): Promise<{ filename: string; pdf: Buffer }> {
  const concept = findSystemDesignConcept(conceptId);
  const html = renderSystemDesignTopicHtml(concept);
  const pdf = await renderer(html);
  const safeSlug = concept.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  return { filename: `devtrack-sd-${safeSlug}.pdf`, pdf };
}

export async function generateSystemDesignModulePdf(
  moduleId: string,
  renderer: PdfRenderer = renderExportPdf
): Promise<{ filename: string; pdf: Buffer }> {
  const items = findSystemDesignModuleConcepts(moduleId);
  const html = renderSystemDesignModuleHtml(items);
  const pdf = await renderer(html);
  const safeSlug = moduleId.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  return { filename: `devtrack-sd-${safeSlug}.pdf`, pdf };
}
