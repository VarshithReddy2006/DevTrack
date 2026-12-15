// Shared color-coded inline SVG diagram primitives for System Design & CS Concepts.
// Strictly self-contained (zero scripts, external images, or foreignObject) so both browser UI and
// SVG rasterizers render them reliably.

export type DiagramTone =
  | 'slate'
  | 'indigo'
  | 'cyan'
  | 'emerald'
  | 'amber'
  | 'rose'
  | 'violet';

interface ToneStyle {
  fill: string;
  stroke: string;
  header: string;
  text: string;
  subtext: string;
}

export const TONES: Record<DiagramTone, ToneStyle> = {
  slate: { fill: '#f8fafc', stroke: '#94a3b8', header: '#475569', text: '#0f172a', subtext: '#475569' },
  indigo: { fill: '#eef2ff', stroke: '#818cf8', header: '#4f46e5', text: '#1e1b4b', subtext: '#4338ca' },
  cyan: { fill: '#ecfeff', stroke: '#22d3ee', header: '#0891b2', text: '#083344', subtext: '#0e7490' },
  emerald: { fill: '#ecfdf5', stroke: '#34d399', header: '#059669', text: '#064e3b', subtext: '#047857' },
  amber: { fill: '#fffbeb', stroke: '#fbbf24', header: '#d97706', text: '#451a03', subtext: '#b45309' },
  rose: { fill: '#fff1f2', stroke: '#fb7185', header: '#e11d48', text: '#4c0519', subtext: '#be123c' },
  violet: { fill: '#f5f3ff', stroke: '#a78bfa', header: '#7c3aed', text: '#2e1065', subtext: '#6d28d9' },
};

export interface BoxSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  tone: DiagramTone;
}

export interface ArrowSpec {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  label?: string;
  lx?: number;
  ly?: number;
  dashed?: boolean;
  color?: string;
}

export interface ZoneSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  label: string;
  tone?: DiagramTone;
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderZone(z: ZoneSpec): string {
  const palette = TONES[z.tone ?? 'slate'];
  return `<g>
  <rect x="${z.x}" y="${z.y}" width="${z.w}" height="${z.h}" rx="12" fill="${palette.fill}" fill-opacity="0.45" stroke="${palette.stroke}" stroke-dasharray="5 4" stroke-width="1.2"/>
  <text x="${z.x + 12}" y="${z.y + 16}" font-size="10" font-weight="700" fill="${palette.subtext}" letter-spacing="0.06em">${esc(z.label.toUpperCase())}</text>
</g>`;
}

function renderBox(b: BoxSpec): string {
  const palette = TONES[b.tone];
  const cx = b.x + b.w / 2;
  const cy = b.sub ? b.y + b.h / 2 + 1 : b.y + b.h / 2 + 4;
  return `<g>
  <rect x="${b.x}" y="${b.y}" width="${b.w}" height="${b.h}" rx="10" fill="${palette.fill}" stroke="${palette.stroke}" stroke-width="1.6"/>
  <rect x="${b.x}" y="${b.y}" width="${b.w}" height="6" rx="3" fill="${palette.header}"/>
  <text x="${cx}" y="${cy}" text-anchor="middle" font-size="11.5" font-weight="700" fill="${palette.text}">${esc(b.title)}</text>
  ${b.sub ? `<text x="${cx}" y="${cy + 14}" text-anchor="middle" font-size="9.5" font-weight="500" fill="${palette.subtext}">${esc(b.sub)}</text>` : ''}
</g>`;
}

function renderArrow(id: string, a: ArrowSpec): string {
  const color = a.color || '#64748b';
  const lx = a.lx ?? (a.x1 + a.x2) / 2;
  const ly = a.ly ?? (a.y1 + a.y2) / 2 - 6;
  return `<g>
  <line x1="${a.x1}" y1="${a.y1}" x2="${a.x2}" y2="${a.y2}" stroke="${color}" stroke-width="1.7" ${a.dashed ? 'stroke-dasharray="4 3"' : ''} marker-end="url(#arr-${esc(id)})"/>
  ${a.label ? `<rect x="${lx - Math.max(24, a.label.length * 3.1)}" y="${ly - 9}" width="${Math.max(48, a.label.length * 6.2)}" height="13" rx="4" fill="#ffffff" fill-opacity="0.92"/><text x="${lx}" y="${ly}" text-anchor="middle" font-size="9" font-weight="600" fill="${color}">${esc(a.label)}</text>` : ''}
</g>`;
}

export function buildSvg(
  id: string,
  caption: string,
  opts: {
    height?: number;
    zones?: ZoneSpec[];
    boxes: BoxSpec[];
    arrows?: ArrowSpec[];
    notes?: Array<{ x: number; y: number; text: string; tone?: DiagramTone }>;
  }
): string {
  const h = opts.height ?? 265;
  const zones = (opts.zones ?? []).map(renderZone).join('\n');
  const arrows = (opts.arrows ?? []).map((a) => renderArrow(id, a)).join('\n');
  const boxes = opts.boxes.map(renderBox).join('\n');
  const notes = (opts.notes ?? [])
    .map((n) => {
      const c = TONES[n.tone ?? 'slate'].subtext;
      return `<text x="${n.x}" y="${n.y}" font-size="10" font-weight="600" fill="${c}">${esc(n.text)}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 760 ${h}" role="img" aria-label="${esc(caption)}" style="width:100%;height:auto;display:block;font-family:'Segoe UI',Inter,Arial,sans-serif">
  <defs>
    <marker id="arr-${esc(id)}" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
      <path d="M 0 1 L 10 5 L 0 9 z" fill="#64748b"/>
    </marker>
  </defs>
  <rect width="760" height="${h}" rx="14" fill="#ffffff" stroke="#e2e8f0" stroke-width="1.2"/>
  <rect width="760" height="28" rx="14" fill="#f8fafc"/>
  <text x="16" y="18" font-size="10.5" font-weight="800" fill="#334155" letter-spacing="0.04em">${esc(caption.toUpperCase())}</text>
  ${zones}
  ${arrows}
  ${boxes}
  ${notes}
</svg>`;
}
