import { createHmac, randomUUID } from 'node:crypto';
import { createRequire } from 'node:module';
import path from 'node:path';
import { escapeTypst } from '../../resume/export/latexTemplates.js';
import type { SystemDesignConceptDefinition } from './concepts.types.js';
import { ConceptsError } from './concepts.service.js';
import { SYSTEM_DESIGN_CATALOG } from './systemDesignCatalog.js';

const require = createRequire(import.meta.url);

export interface PdfWatermarkContext {
  watermarkEmail: string;
  issuedAt: string;
  traceHash: string;
}

export interface PdfShadowAsset {
  typstPath: string;
  content: Buffer;
}

export type TypstPdfRenderer = (
  typstSource: string,
  assets: PdfShadowAsset[]
) => Promise<Buffer>;

const LEVEL_STYLES: Record<
  SystemDesignConceptDefinition['level'],
  { label: string; bg: string; fg: string }
> = {
  beginner: { label: 'Beginner', bg: '#ecfdf5', fg: '#047857' },
  intermediate: { label: 'Intermediate', bg: '#eef2ff', fg: '#4338ca' },
  advanced: { label: 'Advanced', bg: '#f5f3ff', fg: '#6d28d9' },
  'case-study': { label: 'Case Study', bg: '#fffbeb', fg: '#b45309' },
};

function getWatermarkSecret(): string {
  return (
    process.env.PDF_WATERMARK_SECRET ||
    process.env.DOSSIER_SIGNING_SECRET ||
    process.env.OBJECT_STORAGE_SIGNING_SECRET ||
    process.env.JWT_SECRET ||
    'devtrack-system-design-watermark-dev-secret'
  );
}

export function buildWatermarkContext(params: {
  userId: string;
  email: string;
  resourceId: string;
  now?: Date;
}): PdfWatermarkContext {
  const email = (params.email || `user-${params.userId}@devtrack.local`).trim();
  const dateObj = params.now ?? new Date();
  const issuedAt = dateObj.toISOString().slice(0, 10);
  const traceHash = createHmac('sha256', getWatermarkSecret())
    .update(`${params.userId}:${email}:${params.resourceId}:${dateObj.toISOString()}`)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();

  return { watermarkEmail: email, issuedAt, traceHash };
}

/**
 * Escapes Typst markup characters AND double-slashes so prose/emails cannot inject
 * Typst labels (`@foo`), math (`$`), headings (`=`), functions (`#`), or line comments (`//`).
 */
export function escapeTypstContent(value: string | number | null | undefined): string {
  return escapeTypst(String(value ?? ''))
    .replace(/=/g, '\\=')
    .replace(/\/\//g, '/\u200B/');
}

function escapeTypstString(value: string | number | null | undefined): string {
  return String(value ?? '')
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/\r?\n/g, ' ');
}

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

let cachedTypstCompiler: any = null;

function getTypstCompiler() {
  if (!cachedTypstCompiler) {
    const { NodeCompiler } = require('@myriaddreamin/typst-ts-node-compiler');
    cachedTypstCompiler = NodeCompiler.create();
  }
  return cachedTypstCompiler;
}

export async function renderSvgToPngBuffer(svgMarkup: string): Promise<Buffer | null> {
  const safeSvg = sanitizeInlineSvg(svgMarkup);
  if (!safeSvg) return null;
  const { Resvg } = require('@resvg/resvg-js');
  const rendered = new Resvg(safeSvg, {
    fitTo: { mode: 'width', value: 1400 },
  }).render();
  return Buffer.from(rendered.asPng());
}

export const defaultTypstRenderer: TypstPdfRenderer = async (typstSource, assets) => {
  const compiler = getTypstCompiler();
  const mappedPaths: string[] = [];
  try {
    for (const asset of assets) {
      const absPath = path.resolve(process.cwd(), asset.typstPath.replace(/^\/+/, ''));
      compiler.mapShadow(absPath, asset.content);
      mappedPaths.push(absPath);
    }
    const raw = compiler.pdf({ mainFileContent: typstSource });
    const pdf = Buffer.isBuffer(raw) ? raw : Buffer.from(raw);
    if (pdf.subarray(0, 5).toString() !== '%PDF-') {
      throw new Error('Generated document is not a valid PDF');
    }
    return pdf;
  } finally {
    for (const absPath of mappedPaths) {
      try {
        compiler.unmapShadow(absPath);
      } catch {
        // Ignore unmap cleanup errors
      }
    }
  }
};

function renderTopicTypstBlock(
  concept: SystemDesignConceptDefinition,
  diagramTypstPath: string | null,
  pageBreakBefore: boolean
): string {
  const lvl = LEVEL_STYLES[concept.level];
  const breakCmd = pageBreakBefore ? '#pagebreak(weak: true)\n' : '';

  const flowItems = concept.architectureFlow
    .map(
      (step, idx) =>
        `#block(width: 100%, fill: rgb("#f8fafc"), stroke: 0.7pt + rgb("#cbd5e1"), radius: 5pt, inset: 7pt, breakable: false)[
  #grid(columns: (18pt, 1fr), gutter: 6pt,
    [#box(fill: rgb("#4f46e5"), radius: 9pt, inset: (x: 5pt, y: 2pt))[#text(size: 7.5pt, weight: "bold", fill: white)[${idx + 1}]]],
    [#text(size: 8.6pt, fill: rgb("#1e293b"))[${escapeTypstContent(step)}]]
  )
]`
    )
    .join('\n#v(3pt)\n');

  const tradeOffRows = concept.tradeOffs
    .map(
      (row) =>
        `[${escapeTypstContent(row.topic)}], [#text(fill: rgb("#065f46"))[${escapeTypstContent(row.whenToUse)}]], [#text(fill: rgb("#9f1239"))[${escapeTypstContent(row.whenToAvoid)}]], [${escapeTypstContent(row.alternative || '—')}],`
    )
    .join('\n  ');

  const benchmarkCards = concept.scaleBenchmarks
    .map(
      (b) => `[#block(width: 100%, height: auto, fill: rgb("#fffbeb"), stroke: 0.7pt + rgb("#fcd34d"), radius: 5pt, inset: 7pt, breakable: false)[
  #text(size: 7pt, weight: "bold", fill: rgb("#92400e"))[${escapeTypstContent(b.label.toUpperCase())}] \\
  #text(size: 10pt, weight: "bold", fill: rgb("#451a03"))[${escapeTypstContent(b.value)}]
  ${b.note ? `\\\n  #text(size: 7.5pt, fill: rgb("#78350f"))[${escapeTypstContent(b.note)}]` : ''}
]]`
    )
    .join(',\n  ');

  const youtubeCards = concept.youtubeLinks
    .map((yt) => {
      const safeHref = escapeTypstString(sanitizeExternalUrl(yt.url));
      return `[#block(width: 100%, fill: white, stroke: 0.7pt + rgb("#f9a8d4"), radius: 5pt, inset: 7pt, breakable: false)[
  #box(fill: rgb("#be185d"), radius: 3pt, inset: (x: 5pt, y: 1.5pt))[#text(size: 6.8pt, weight: "bold", fill: white)[${escapeTypstContent(yt.channel.toUpperCase())}]] \\
  #v(2pt)
  #link("${safeHref}")[#text(size: 8.5pt, weight: "bold", fill: rgb("#4338ca"))[#underline[${escapeTypstContent(yt.title)}]]]
  ${yt.focus ? `\\\n  #text(size: 7.5pt, fill: rgb("#475569"))[${escapeTypstContent(yt.focus)}]` : ''}
]]`;
    })
    .join(',\n  ');

  const qaCards = concept.rapidQA
    .map(
      (qa, idx) =>
        `#block(width: 100%, fill: rgb("#f8fafc"), stroke: 0.8pt + rgb("#c7d2fe"), radius: 6pt, inset: 8pt, breakable: false)[
  #grid(columns: (auto, 1fr), gutter: 6pt,
    [#box(fill: rgb("#4f46e5"), radius: 4pt, inset: (x: 5pt, y: 2pt))[#text(size: 7.5pt, weight: "bold", fill: white)[Q${idx + 1}]]],
    [#text(size: 8.8pt, weight: "bold", fill: rgb("#0f172a"))[${escapeTypstContent(qa.question)}]]
  )
  #v(4pt)
  #block(width: 100%, fill: white, stroke: (left: 2.5pt + rgb("#10b981")), radius: 3pt, inset: (x: 7pt, y: 5pt))[
    #text(size: 8.4pt, fill: rgb("#1e293b"))[*Answer:* ${escapeTypstContent(qa.answer)}]
  ]
]`
    )
    .join('\n#v(5pt)\n');

  return `${breakCmd}
// Hero Banner
#block(
  width: 100%,
  fill: gradient.linear(rgb("#4338ca"), rgb("#6d28d9"), rgb("#0d9488"), angle: 18deg),
  radius: 8pt,
  inset: 13pt,
  breakable: false,
)[
  #grid(columns: (1fr, auto), gutter: 6pt,
    [
      #box(fill: white.transparentize(82%), stroke: 0.6pt + white.transparentize(65%), radius: 10pt, inset: (x: 7pt, y: 2pt))[
        #text(size: 7.2pt, weight: "bold", fill: white)[${escapeTypstContent(concept.moduleTitle)}]
      ]
      #h(5pt)
      #box(fill: rgb("${lvl.bg}"), radius: 10pt, inset: (x: 7pt, y: 2pt))[
        #text(size: 7.2pt, weight: "bold", fill: rgb("${lvl.fg}"))[${escapeTypstContent(lvl.label.toUpperCase())}]
      ]
    ],
    [#text(size: 8pt, weight: "semibold", fill: white.transparentize(10%))[\\~${concept.estimatedMinutes} min study]]
  )
  #v(5pt)
  #text(size: 14.5pt, weight: "bold", fill: white)[${concept.moduleOrder}.${concept.subtopicOrder} ${escapeTypstContent(concept.title)}]
  #v(2pt)
  #text(size: 8.8pt, fill: white.transparentize(12%))[${escapeTypstContent(concept.subtitle)}]
]

#v(7pt)

// Executive Summary
#block(
  width: 100%,
  fill: rgb("#eef2ff"),
  stroke: (left: 3pt + rgb("#4f46e5")),
  radius: (right: 6pt),
  inset: 9pt,
  breakable: false,
)[
  #text(size: 7.5pt, weight: "bold", fill: rgb("#4338ca"))[EXECUTIVE SUMMARY & KEY TAKEAWAY] \\
  #v(2pt)
  #text(size: 8.8pt, fill: rgb("#1e1b4b"))[${escapeTypstContent(concept.summary)}]
]

${
  diagramTypstPath
    ? `#v(7pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[ARCHITECTURE BLUEPRINT]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)
#block(width: 100%, fill: rgb("#f8fafc"), stroke: 0.8pt + rgb("#cbd5e1"), radius: 7pt, inset: 7pt, breakable: false)[
  #image("${escapeTypstString(diagramTypstPath)}", width: 100%)
]`
    : ''
}

#v(8pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[STRUCTURED STUDY NOTES]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)

#block(width: 100%, fill: rgb("#eef2ff"), stroke: 0.7pt + rgb("#c7d2fe"), radius: 6pt, inset: 8pt, breakable: false)[
  #text(size: 7.8pt, weight: "bold", fill: rgb("#3730a3"))[CORE DEEP DIVE]
  ${concept.studyNotes.coreDeepDive.map((item) => `\n  - #text(size: 8.4pt, fill: rgb("#1e293b"))[${escapeTypstContent(item)}]`).join('')}
]
#v(4pt)
#grid(columns: (1fr, 1fr), gutter: 6pt,
  [#block(width: 100%, fill: rgb("#f0fdfa"), stroke: 0.7pt + rgb("#99f6e4"), radius: 6pt, inset: 8pt, breakable: false)[
    #text(size: 7.8pt, weight: "bold", fill: rgb("#0f766e"))[CAPACITY & SCALE MATH]
    ${concept.studyNotes.capacityAndScale.map((item) => `\n    - #text(size: 8.2pt, fill: rgb("#1e293b"))[${escapeTypstContent(item)}]`).join('')}
  ]],
  [#block(width: 100%, fill: rgb("#fff1f2"), stroke: 0.7pt + rgb("#fecdd3"), radius: 6pt, inset: 8pt, breakable: false)[
    #text(size: 7.8pt, weight: "bold", fill: rgb("#be123c"))[FAILURE MODES & MITIGATIONS]
    ${concept.studyNotes.failureModes.map((item) => `\n    - #text(size: 8.2pt, fill: rgb("#1e293b"))[${escapeTypstContent(item)}]`).join('')}
  ]]
)

#v(8pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[END-TO-END ARCHITECTURE FLOW]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)
${flowItems}

${
  concept.tradeOffs.length > 0
    ? `#v(8pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[TRADE-OFF COMPARISON MATRIX]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)
#table(
  columns: (1.1fr, 1.35fr, 1.35fr, 1fr),
  inset: 6pt,
  stroke: 0.6pt + rgb("#cbd5e1"),
  fill: (x, y) => if y == 0 { rgb("#f1f5f9") } else if x == 1 { rgb("#ecfdf5") } else if x == 2 { rgb("#fff1f2") } else { rgb("#ffffff") },
  [*Pattern*], [*When to Use*], [*When to Avoid*], [*Alternative*],
  ${tradeOffRows}
)`
    : ''
}

${
  concept.scaleBenchmarks.length > 0
    ? `#v(8pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[SCALE & PERFORMANCE BENCHMARKS]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)
#grid(columns: (${concept.scaleBenchmarks.map(() => '1fr').join(', ')}), gutter: 6pt,
  ${benchmarkCards}
)`
    : ''
}

${
  concept.youtubeLinks.length > 0
    ? `#v(8pt)
#block(width: 100%, fill: rgb("#fdf2f8"), stroke: 0.8pt + rgb("#fbcfe8"), radius: 6pt, inset: 9pt, breakable: false)[
  #text(size: 8.2pt, weight: "bold", fill: rgb("#9d174d"))[CURATED YOUTUBE DEEP-DIVE TALKS]
  #v(5pt)
  #grid(columns: (1fr, 1fr), gutter: 6pt,
    ${youtubeCards}
  )
]`
    : ''
}

#v(8pt)
#text(size: 8.5pt, weight: "bold", fill: rgb("#334155"))[INTERVIEW QUESTIONS & MODEL ANSWERS (${concept.rapidQA.length})]
#v(-4pt)
#line(length: 100%, stroke: 0.8pt + rgb("#cbd5e1"))
#v(4pt)
${qaCards}

#v(8pt)
#block(width: 100%, fill: rgb("#eef2ff"), stroke: 0.8pt + rgb("#a5b4fc"), radius: 6pt, inset: 9pt, breakable: false)[
  #text(size: 7.5pt, weight: "bold", fill: rgb("#4338ca"))[WHITEBOARD DESIGN DRILL] \\
  #v(2pt)
  #text(size: 8.6pt, weight: "semibold", fill: rgb("#1e1b4b"))[${escapeTypstContent(concept.practicePrompt)}]
]
`;
}

function wrapTypstDocument(
  title: string,
  bodyTypst: string,
  watermark: PdfWatermarkContext
): string {
  const escapedEmailMarkup = escapeTypstContent(watermark.watermarkEmail);
  const escapedEmailAttr = escapeTypstString(watermark.watermarkEmail);
  const escapedTitleAttr = escapeTypstString(title);
  const escapedDate = escapeTypstContent(watermark.issuedAt);
  const escapedTrace = escapeTypstContent(watermark.traceHash);

  return `
#set document(
  title: "${escapedTitleAttr}",
  author: "DevTrack · ${escapedEmailAttr}",
  keywords: ("DevTrack", "${escapedEmailAttr}", "${escapeTypstString(watermark.traceHash)}", "System Design Notes")
)

#set page(
  paper: "a4",
  margin: (top: 1.35cm, bottom: 1.85cm, x: 1.25cm),
  background: {
    place(center + horizon, grid(
      columns: (1fr, 1fr),
      rows: (1fr, 1fr, 1fr, 1fr),
      gutter: 14pt,
      ..range(8).map(idx => align(center + horizon, rotate(-35deg,
        if calc.rem(idx, 2) == 0 [
          #text(size: 20pt, weight: "black", fill: rgb("#4338ca").transparentize(92%))[DevTrack]
        ] else [
          #text(size: 8.5pt, weight: "bold", fill: rgb("#0f766e").transparentize(90%))[Licensed to: ${escapedEmailMarkup} · ${escapedDate}]
        ]
      )))
    ))
  },
  footer: context {
    set text(size: 7.8pt, fill: rgb("#64748b"))
    line(length: 100%, stroke: 0.6pt + rgb("#cbd5e1"))
    v(3pt)
    grid(
      columns: (1fr, auto),
      gutter: 8pt,
      [DevTrack System Design Notes · Issued to ${escapedEmailMarkup} · ID ${escapedTrace}],
      [#text(weight: "bold", fill: rgb("#4f46e5"))[Page #counter(page).display("1 / 1", both: true)]]
    )
  }
)

#set text(
  font: ("DejaVu Sans", "Liberation Sans", "Segoe UI", "Helvetica", "Arial", "sans-serif"),
  size: 9pt,
  fill: rgb("#0f172a"),
  lang: "en",
)
#set par(leading: 0.55em, justify: false)

${bodyTypst}
`;
}

export async function renderSystemDesignTopicTypst(
  concept: SystemDesignConceptDefinition,
  watermark: PdfWatermarkContext,
  assetNonce: string = randomUUID().slice(0, 8)
): Promise<{ typstSource: string; assets: PdfShadowAsset[] }> {
  const pngBuffer = await renderSvgToPngBuffer(concept.diagramSvg);
  const assets: PdfShadowAsset[] = [];
  let diagramPath: string | null = null;
  if (pngBuffer) {
    diagramPath = `/__sd_${assetNonce}_${concept.id}.png`;
    assets.push({ typstPath: diagramPath, content: pngBuffer });
  }
  const body = renderTopicTypstBlock(concept, diagramPath, false);
  return {
    typstSource: wrapTypstDocument(`DevTrack System Design — ${concept.title}`, body, watermark),
    assets,
  };
}

export async function renderSystemDesignModuleTypst(
  concepts: SystemDesignConceptDefinition[],
  watermark: PdfWatermarkContext,
  assetNonce: string = randomUUID().slice(0, 8)
): Promise<{ typstSource: string; assets: PdfShadowAsset[] }> {
  if (concepts.length === 0) {
    throw new ConceptsError('No concepts found in module', 404, 'MODULE_NOT_FOUND');
  }
  const ordered = [...concepts].sort((a, b) => a.subtopicOrder - b.subtopicOrder);
  const first = ordered[0]!;
  const totalQAs = ordered.reduce((acc, c) => acc + c.rapidQA.length, 0);

  const cover = `
#block(
  width: 100%,
  fill: gradient.linear(rgb("#312e81"), rgb("#4f46e5"), rgb("#0d9488"), angle: 16deg),
  radius: 9pt,
  inset: 16pt,
  breakable: false,
)[
  #text(size: 7.8pt, weight: "bold", fill: white.transparentize(15%))[DEVTRACK · COMPLETE SYSTEM DESIGN MODULE PACK]
  #v(4pt)
  #text(size: 16pt, weight: "bold", fill: white)[${escapeTypstContent(first.moduleTitle)}]
  #v(3pt)
  #text(size: 9pt, fill: white.transparentize(10%))[Includes ${ordered.length} illustrated topics, architecture diagrams, YouTube references, and ${totalQAs} interview Q\\&As.]
]
#v(10pt)
`;

  const assets: PdfShadowAsset[] = [];
  const topicBlocks: string[] = [];

  for (let i = 0; i < ordered.length; i++) {
    const item = ordered[i]!;
    const pngBuffer = await renderSvgToPngBuffer(item.diagramSvg);
    let diagramPath: string | null = null;
    if (pngBuffer) {
      diagramPath = `/__sd_${assetNonce}_${item.id}.png`;
      assets.push({ typstPath: diagramPath, content: pngBuffer });
    }
    topicBlocks.push(renderTopicTypstBlock(item, diagramPath, i > 0));
  }

  return {
    typstSource: wrapTypstDocument(
      `DevTrack System Design — ${first.moduleTitle}`,
      `${cover}${topicBlocks.join('\n')}`,
      watermark
    ),
    assets,
  };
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
  user: { userId: string; email: string },
  renderer: TypstPdfRenderer = defaultTypstRenderer
): Promise<{ filename: string; pdf: Buffer; watermark: PdfWatermarkContext; typstSource: string }> {
  const concept = findSystemDesignConcept(conceptId);
  const watermark = buildWatermarkContext({
    userId: user.userId,
    email: user.email,
    resourceId: concept.id,
  });
  const { typstSource, assets } = await renderSystemDesignTopicTypst(concept, watermark);
  const pdf = await renderer(typstSource, assets);
  const safeSlug = concept.id.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  return { filename: `devtrack-sd-${safeSlug}.pdf`, pdf, watermark, typstSource };
}

export async function generateSystemDesignModulePdf(
  moduleId: string,
  user: { userId: string; email: string },
  renderer: TypstPdfRenderer = defaultTypstRenderer
): Promise<{ filename: string; pdf: Buffer; watermark: PdfWatermarkContext; typstSource: string }> {
  const items = findSystemDesignModuleConcepts(moduleId);
  const watermark = buildWatermarkContext({
    userId: user.userId,
    email: user.email,
    resourceId: moduleId,
  });
  const { typstSource, assets } = await renderSystemDesignModuleTypst(items, watermark);
  const pdf = await renderer(typstSource, assets);
  const safeSlug = moduleId.replace(/[^a-z0-9-]/gi, '-').toLowerCase();
  return { filename: `devtrack-sd-${safeSlug}.pdf`, pdf, watermark, typstSource };
}
