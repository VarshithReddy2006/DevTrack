// Reusable color-coded inline SVG architecture diagrams for all 26 System Design subtopics.
// Strictly self-contained (zero scripts, external images, or foreignObject) so both browser UI and
// CSP-sandboxed Chromium PDF export render them reliably.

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

const TONES: Record<DiagramTone, ToneStyle> = {
  slate: { fill: '#f8fafc', stroke: '#94a3b8', header: '#475569', text: '#0f172a', subtext: '#475569' },
  indigo: { fill: '#eef2ff', stroke: '#818cf8', header: '#4f46e5', text: '#1e1b4b', subtext: '#4338ca' },
  cyan: { fill: '#ecfeff', stroke: '#22d3ee', header: '#0891b2', text: '#083344', subtext: '#0e7490' },
  emerald: { fill: '#ecfdf5', stroke: '#34d399', header: '#059669', text: '#064e3b', subtext: '#047857' },
  amber: { fill: '#fffbeb', stroke: '#fbbf24', header: '#d97706', text: '#451a03', subtext: '#b45309' },
  rose: { fill: '#fff1f2', stroke: '#fb7185', header: '#e11d48', text: '#4c0519', subtext: '#be123c' },
  violet: { fill: '#f5f3ff', stroke: '#a78bfa', header: '#7c3aed', text: '#2e1065', subtext: '#6d28d9' },
};

interface BoxSpec {
  x: number;
  y: number;
  w: number;
  h: number;
  title: string;
  sub?: string;
  tone: DiagramTone;
}

interface ArrowSpec {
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

interface ZoneSpec {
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

function buildSvg(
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

const DIAGRAM_BUILDERS: Record<string, () => string> = {
  // ─── Module 1 ───────────────────────────────────────────────────────────────
  'sd-estimation-framework': () =>
    buildSvg('sd-estimation-framework', 'Back-of-the-Envelope Framework & Latency Ladder', {
      zones: [
        { x: 16, y: 38, w: 728, h: 96, label: 'Step 1-4 System Design Funnel', tone: 'indigo' },
        { x: 16, y: 146, w: 728, h: 106, label: 'Reference Order-of-Magnitude Numbers', tone: 'emerald' },
      ],
      boxes: [
        { x: 30, y: 66, w: 150, h: 54, title: '1. Clarify Scope', sub: 'DAU, Read:Write ratio', tone: 'indigo' },
        { x: 212, y: 66, w: 155, h: 54, title: '2. Estimate Scale', sub: 'QPS = Req / 86,400s', tone: 'cyan' },
        { x: 400, y: 66, w: 155, h: 54, title: '3. High-Level API', sub: 'Core services + DBs', tone: 'violet' },
        { x: 584, y: 66, w: 145, h: 54, title: '4. Deep Dive', sub: 'Bottlenecks & SPoF', tone: 'amber' },
        { x: 30, y: 174, w: 160, h: 62, title: 'RAM / Redis Ref', sub: '~100 ns - 0.5 ms', tone: 'emerald' },
        { x: 210, y: 174, w: 160, h: 62, title: 'SSD Random Read', sub: '~100 us - 1 ms', tone: 'cyan' },
        { x: 390, y: 174, w: 165, h: 62, title: 'Same-DC / Cross-DC', sub: '0.5 ms vs 150 ms RTT', tone: 'amber' },
        { x: 574, y: 174, w: 156, h: 62, title: 'Rule of 100k/day', sub: '10M req/day ~ 115 QPS', tone: 'rose' },
      ],
      arrows: [
        { x1: 180, y1: 93, x2: 212, y2: 93 },
        { x1: 367, y1: 93, x2: 400, y2: 93 },
        { x1: 555, y1: 93, x2: 584, y2: 93 },
      ],
    }),

  'sd-scaling': () =>
    buildSvg('sd-scaling', 'Stateless Horizontal Scale-Out vs Vertical Ceiling', {
      zones: [
        { x: 18, y: 40, w: 200, h: 208, label: 'Vertical (Single Node)', tone: 'rose' },
        { x: 238, y: 40, w: 504, h: 208, label: 'Horizontal Stateless Fleet + External State', tone: 'emerald' },
      ],
      boxes: [
        { x: 38, y: 74, w: 160, h: 66, title: 'Scale-Up Box', sub: 'Huge CPU/RAM = SPOF', tone: 'rose' },
        { x: 38, y: 166, w: 160, h: 58, title: 'Hardware Ceiling', sub: 'Non-linear cost jump', tone: 'slate' },
        { x: 254, y: 112, w: 115, h: 56, title: 'Load Balancer', sub: 'Routes traffic', tone: 'indigo' },
        { x: 412, y: 66, w: 135, h: 48, title: 'App Pod 1..N', sub: 'Stateless CPU tier', tone: 'cyan' },
        { x: 412, y: 128, w: 135, h: 48, title: 'Auto-Scale Fleet', sub: 'P99 & queue trigger', tone: 'cyan' },
        { x: 590, y: 66, w: 135, h: 52, title: 'Redis Cluster', sub: 'External sessions', tone: 'amber' },
        { x: 590, y: 136, w: 135, h: 56, title: 'Primary + Replicas', sub: 'Read scale-out', tone: 'emerald' },
        { x: 412, y: 190, w: 313, h: 44, title: 'Object Storage (S3) for Static Blobs', sub: 'Zero local disk dependency on web nodes', tone: 'violet' },
      ],
      arrows: [
        { x1: 369, y1: 126, x2: 412, y2: 90 },
        { x1: 369, y1: 146, x2: 412, y2: 152 },
        { x1: 547, y1: 90, x2: 590, y2: 90 },
        { x1: 547, y1: 152, x2: 590, y2: 162 },
      ],
    }),

  'sd-cap-pacelc': () =>
    buildSvg('sd-cap-pacelc', 'CAP Theorem & PACELC Decision Split Under Network Partition', {
      boxes: [
        { x: 280, y: 44, w: 200, h: 46, title: 'Network Partition (P)?', sub: 'Inter-node link drops packets', tone: 'rose' },
        { x: 44, y: 130, w: 195, h: 64, title: 'CP Choice (Fail Writes)', sub: 'Linearizable quorum, reject minority', tone: 'indigo' },
        { x: 278, y: 130, w: 204, h: 64, title: 'AP Choice (Stay Live)', sub: 'Accept divergent writes + reconcile', tone: 'amber' },
        { x: 520, y: 130, w: 208, h: 64, title: 'Else Healthy Network (E)', sub: 'Pick Low Latency (L) vs Strong (C)', tone: 'emerald' },
        { x: 44, y: 208, w: 195, h: 40, title: 'Spanner / Etcd / Banking', tone: 'slate' },
        { x: 278, y: 208, w: 204, h: 40, title: 'DynamoDB / Cassandra', tone: 'slate' },
        { x: 520, y: 208, w: 208, h: 40, title: 'PA/EL (Low RTT) vs PC/EC', tone: 'cyan' },
      ],
      arrows: [
        { x1: 330, y1: 90, x2: 145, y2: 130, label: 'Pick C', lx: 222, ly: 112 },
        { x1: 380, y1: 90, x2: 380, y2: 130, label: 'Pick A', lx: 380, ly: 114 },
        { x1: 430, y1: 90, x2: 620, y2: 130, label: 'No Partition', lx: 545, ly: 112 },
      ],
    }),

  'sd-multi-region': () =>
    buildSvg('sd-multi-region', 'Availability Nines, Active-Passive vs Active-Active Geo Failover', {
      zones: [
        { x: 24, y: 98, w: 336, h: 152, label: 'Region US-East (Primary)', tone: 'indigo' },
        { x: 396, y: 98, w: 340, h: 152, label: 'Region EU-West (Active / Standby)', tone: 'emerald' },
      ],
      boxes: [
        { x: 270, y: 38, w: 220, h: 46, title: 'GeoDNS / Anycast Health Router', sub: 'Detects regional failure in < 30s', tone: 'cyan' },
        { x: 42, y: 128, w: 140, h: 52, title: 'US Edge + API', sub: 'Serves AMER traffic', tone: 'indigo' },
        { x: 200, y: 128, w: 144, h: 52, title: 'Region Primary DB', sub: 'Synchronous local HA', tone: 'emerald' },
        { x: 414, y: 128, w: 142, h: 52, title: 'EU Edge + API', sub: 'Active-Active or Warm', tone: 'emerald' },
        { x: 576, y: 128, w: 144, h: 52, title: 'Regional Peer DB', sub: 'Async / CRDT sync', tone: 'amber' },
        { x: 42, y: 196, w: 302, h: 40, title: '99.9% = 8.76h/yr  |  99.99% = 52.6m/yr', sub: 'Cross-AZ sync first, cross-region async', tone: 'slate' },
        { x: 414, y: 196, w: 306, h: 40, title: 'Conflict Strategy: CRDT / LWW / Partitioned Home', sub: 'Home-region pinning avoids split-brain', tone: 'rose' },
      ],
      arrows: [
        { x1: 310, y1: 84, x2: 125, y2: 128, label: 'Healthy' },
        { x1: 450, y1: 84, x2: 490, y2: 128, label: 'Geo / Failover' },
        { x1: 344, y1: 154, x2: 576, y2: 154, label: 'Async WAN Log', dashed: true },
      ],
    }),

  // ─── Module 2 ───────────────────────────────────────────────────────────────
  'sd-dns-cdn': () =>
    buildSvg('sd-dns-cdn', 'DNS Resolution -> Anycast Routing -> Edge CDN -> Origin Shield', {
      boxes: [
        { x: 20, y: 92, w: 115, h: 60, title: 'Client Browser', sub: 'Checks local cache', tone: 'slate' },
        { x: 162, y: 48, w: 145, h: 52, title: 'DNS Resolver + NS', sub: 'Returns Anycast IP', tone: 'indigo' },
        { x: 162, y: 148, w: 145, h: 56, title: 'CDN Edge PoP', sub: 'Hit < 20ms RTT', tone: 'cyan' },
        { x: 368, y: 148, w: 155, h: 56, title: 'Origin Shield', sub: 'Coalesces edge miss', tone: 'amber' },
        { x: 582, y: 148, w: 155, h: 56, title: 'S3 / Origin Tier', sub: 'Push vs Pull fetch', tone: 'emerald' },
        { x: 368, y: 48, w: 369, h: 64, title: 'Cache Control & BGP Anycast Routing', sub: 'Immutable hashed bundles (max-age=1y) + Surrogate-Key purge', tone: 'violet' },
      ],
      arrows: [
        { x1: 135, y1: 108, x2: 162, y2: 74, label: 'Resolve' },
        { x1: 135, y1: 138, x2: 162, y2: 174, label: 'HTTPS' },
        { x1: 307, y1: 176, x2: 368, y2: 176, label: 'Miss' },
        { x1: 523, y1: 176, x2: 582, y2: 176, label: 'Fetch' },
      ],
    }),

  'sd-load-balancing': () =>
    buildSvg('sd-load-balancing', 'Two-Tier L4/L7 Load Balancing & Health Checks', {
      boxes: [
        { x: 20, y: 104, w: 118, h: 60, title: 'Global Clients', sub: 'TCP / HTTPS', tone: 'slate' },
        { x: 174, y: 104, w: 148, h: 60, title: 'L4 Network LB', sub: 'Packet/TCP pass-thru', tone: 'cyan' },
        { x: 364, y: 104, w: 162, h: 60, title: 'L7 App LB (Envoy)', sub: 'TLS, paths & headers', tone: 'indigo' },
        { x: 576, y: 48, w: 160, h: 50, title: '/api -> Service A', sub: 'Least-Conn / Weighted', tone: 'emerald' },
        { x: 576, y: 110, w: 160, h: 50, title: '/ws -> Socket Pool', sub: 'Consistent IP hash', tone: 'violet' },
        { x: 576, y: 172, w: 160, h: 56, title: 'Unhealthy Node', sub: 'Ejected via /healthz', tone: 'rose' },
      ],
      arrows: [
        { x1: 138, y1: 134, x2: 174, y2: 134 },
        { x1: 322, y1: 134, x2: 364, y2: 134, label: 'VIP' },
        { x1: 526, y1: 118, x2: 576, y2: 74 },
        { x1: 526, y1: 134, x2: 576, y2: 135 },
        { x1: 526, y1: 150, x2: 576, y2: 198, dashed: true, label: 'Fail' },
      ],
    }),

  'sd-api-protocols': () =>
    buildSvg('sd-api-protocols', 'API Gateway / BFF Routing Across REST, GraphQL & gRPC', {
      boxes: [
        { x: 20, y: 58, w: 132, h: 52, title: 'Web Client', sub: 'Browser JSON / REST', tone: 'slate' },
        { x: 20, y: 150, w: 132, h: 52, title: 'Mobile App', sub: 'Low-bandwidth query', tone: 'slate' },
        { x: 198, y: 92, w: 164, h: 80, title: 'API Gateway + BFF', sub: 'Auth, TLS, aggregation', tone: 'indigo' },
        { x: 422, y: 44, w: 150, h: 54, title: 'REST + ETag', sub: 'Cacheable public CRUD', tone: 'cyan' },
        { x: 422, y: 110, w: 150, h: 54, title: 'GraphQL + Loader', sub: 'Batch graph resolver', tone: 'violet' },
        { x: 422, y: 176, w: 150, h: 54, title: 'gRPC Microservice', sub: 'HTTP/2 Protobuf mesh', tone: 'emerald' },
        { x: 604, y: 110, w: 136, h: 66, title: 'Domain Services', sub: 'Low-latency internal', tone: 'amber' },
      ],
      arrows: [
        { x1: 152, y1: 84, x2: 198, y2: 116 },
        { x1: 152, y1: 176, x2: 198, y2: 146 },
        { x1: 362, y1: 108, x2: 422, y2: 71 },
        { x1: 362, y1: 132, x2: 422, y2: 137 },
        { x1: 362, y1: 154, x2: 422, y2: 203 },
        { x1: 572, y1: 203, x2: 604, y2: 156 },
      ],
    }),

  'sd-rate-limiting-gateways': () =>
    buildSvg('sd-rate-limiting-gateways', 'Distributed Rate Limiting with Atomic Redis Lua Scripts', {
      boxes: [
        { x: 20, y: 96, w: 120, h: 60, title: 'Client Spike', sub: 'IP / User / API Key', tone: 'slate' },
        { x: 176, y: 96, w: 155, h: 60, title: 'API Gateway Edge', sub: 'Extracts rate key', tone: 'indigo' },
        { x: 374, y: 46, w: 185, h: 62, title: 'Redis Cluster (Lua)', sub: 'Atomic Token / Sliding', tone: 'amber' },
        { x: 374, y: 148, w: 185, h: 62, title: 'Token Allowed', sub: 'X-RateLimit-Remaining', tone: 'emerald' },
        { x: 598, y: 46, w: 142, h: 62, title: 'HTTP 429 Drop', sub: 'Retry-After header', tone: 'rose' },
        { x: 598, y: 148, w: 142, h: 62, title: 'Upstream API', sub: 'Protected capacity', tone: 'cyan' },
      ],
      arrows: [
        { x1: 140, y1: 126, x2: 176, y2: 126 },
        { x1: 331, y1: 110, x2: 374, y2: 77, label: 'EVALSHA' },
        { x1: 466, y1: 108, x2: 466, y2: 148, label: 'Tokens > 0' },
        { x1: 559, y1: 77, x2: 598, y2: 77, label: 'Empty' },
        { x1: 559, y1: 179, x2: 598, y2: 179, label: 'Forward' },
      ],
    }),

  // ─── Module 3 ───────────────────────────────────────────────────────────────
  'sd-sql-nosql-indexing': () =>
    buildSvg('sd-sql-nosql-indexing', 'B-Tree Page Index vs LSM-Tree Write-Optimized Engine', {
      zones: [
        { x: 16, y: 40, w: 356, h: 208, label: 'Relational B-Tree (Postgres / MySQL)', tone: 'indigo' },
        { x: 388, y: 40, w: 356, h: 208, label: 'LSM-Tree Engine (RocksDB / Cassandra)', tone: 'emerald' },
      ],
      boxes: [
        { x: 32, y: 74, w: 150, h: 52, title: 'Root / Branch Pages', sub: 'O(log N) fanout ~500', tone: 'indigo' },
        { x: 204, y: 74, w: 150, h: 52, title: 'Leaf Page + Heap', sub: 'In-place random update', tone: 'cyan' },
        { x: 32, y: 158, w: 322, h: 66, title: 'ACID, Foreign Keys & Federation Split', sub: 'Fast range scans; shard or denormalize at hot join tables', tone: 'slate' },
        { x: 404, y: 74, w: 148, h: 52, title: 'MemTable + WAL', sub: 'Sequential RAM append', tone: 'emerald' },
        { x: 576, y: 74, w: 152, h: 52, title: 'Immutable SSTables', sub: 'Bloom filter + merge', tone: 'amber' },
        { x: 404, y: 158, w: 324, h: 66, title: 'Background Leveled Compaction', sub: 'Sustains massive write QPS; Bloom filters cut disk reads', tone: 'violet' },
      ],
      arrows: [
        { x1: 182, y1: 100, x2: 204, y2: 100 },
        { x1: 552, y1: 100, x2: 576, y2: 100, label: 'Flush' },
      ],
    }),

  'sd-replication-topologies': () =>
    buildSvg('sd-replication-topologies', 'Replication: Leader-Follower vs Multi-Leader vs Quorum W+R>N', {
      zones: [
        { x: 16, y: 40, w: 234, h: 208, label: 'Leader-Follower', tone: 'indigo' },
        { x: 264, y: 40, w: 232, h: 208, label: 'Multi-Leader (Geo)', tone: 'amber' },
        { x: 510, y: 40, w: 234, h: 208, label: 'Leaderless Quorum', tone: 'emerald' },
      ],
      boxes: [
        { x: 58, y: 70, w: 150, h: 48, title: 'Single Leader (RW)', sub: 'All writes serialized', tone: 'indigo' },
        { x: 30, y: 160, w: 96, h: 56, title: 'Replica 1', sub: 'Sync / Async', tone: 'cyan' },
        { x: 140, y: 160, w: 96, h: 56, title: 'Replica 2', sub: 'Read scaling', tone: 'cyan' },
        { x: 278, y: 74, w: 96, h: 52, title: 'Leader US', sub: 'Local writes', tone: 'amber' },
        { x: 388, y: 74, w: 96, h: 52, title: 'Leader EU', sub: 'Conflict risk', tone: 'amber' },
        { x: 286, y: 160, w: 190, h: 56, title: 'LWW / Vector Clock', sub: 'Resolve write conflicts', tone: 'rose' },
        { x: 526, y: 74, w: 202, h: 56, title: 'Coordinator -> N=3', sub: 'W=2, R=2 => W+R > N', tone: 'emerald' },
        { x: 526, y: 160, w: 202, h: 56, title: 'Read Repair + Hinted', sub: 'Sloppy quorum failover', tone: 'violet' },
      ],
      arrows: [
        { x1: 108, y1: 118, x2: 78, y2: 160 },
        { x1: 158, y1: 118, x2: 188, y2: 160 },
        { x1: 374, y1: 100, x2: 388, y2: 100, dashed: true },
        { x1: 627, y1: 130, x2: 627, y2: 160 },
      ],
    }),

  'sd-replication-sharding': () =>
    buildSvg('sd-replication-sharding', 'Consistent Hashing Ring with Virtual Nodes & Sharded Partitions', {
      boxes: [
        { x: 20, y: 98, w: 135, h: 64, title: 'Shard Router', sub: 'murmur3(shardKey)', tone: 'indigo' },
        { x: 198, y: 48, w: 195, h: 170, title: 'Virtual Node Ring', sub: '0 .. 2^32 Key Space', tone: 'violet' },
        { x: 444, y: 46, w: 145, h: 54, title: 'Shard 0 (A-F)', sub: 'VNodes spread load', tone: 'emerald' },
        { x: 444, y: 112, w: 145, h: 54, title: 'Shard 1 (G-N)', sub: 'Bounded K/N move', tone: 'cyan' },
        { x: 444, y: 178, w: 145, h: 54, title: 'Shard 2 (O-Z)', sub: 'Isolated blast radius', tone: 'amber' },
        { x: 616, y: 80, w: 126, h: 118, title: 'Anti-Hotspot Guard', sub: 'Compound salt key + Reshard split', tone: 'rose' },
      ],
      arrows: [
        { x1: 155, y1: 130, x2: 198, y2: 130, label: 'Hash' },
        { x1: 393, y1: 92, x2: 444, y2: 73 },
        { x1: 393, y1: 134, x2: 444, y2: 139 },
        { x1: 393, y1: 176, x2: 444, y2: 205 },
      ],
    }),

  'sd-nosql-object-storage': () =>
    buildSvg('sd-nosql-object-storage', 'Polyglot Data Store Selection & S3 Erasure-Coded Object Storage', {
      boxes: [
        { x: 22, y: 102, w: 132, h: 62, title: 'Data Classifier', sub: 'Match access query', tone: 'slate' },
        { x: 196, y: 44, w: 158, h: 52, title: 'Key-Value (Redis/DDB)', sub: 'O(1) key lookup', tone: 'amber' },
        { x: 196, y: 108, w: 158, h: 52, title: 'Document (MongoDB)', sub: 'Flexible nested JSON', tone: 'emerald' },
        { x: 196, y: 172, w: 158, h: 52, title: 'Wide-Column (Cass)', sub: 'Time-series write QPS', tone: 'cyan' },
        { x: 394, y: 44, w: 154, h: 64, title: 'Graph DB (Neo4j)', sub: 'N-hop friend traversal', tone: 'violet' },
        { x: 394, y: 134, w: 344, h: 90, title: 'Object Storage (Amazon S3 / GCS)', sub: 'Metadata DB (SQL) + Immutable 11-9s Erasure-Coded Blobs', tone: 'indigo' },
      ],
      arrows: [
        { x1: 154, y1: 118, x2: 196, y2: 70 },
        { x1: 154, y1: 132, x2: 196, y2: 134 },
        { x1: 154, y1: 148, x2: 196, y2: 198 },
        { x1: 354, y1: 72, x2: 394, y2: 76 },
        { x1: 354, y1: 176, x2: 394, y2: 176 },
      ],
    }),

  // ─── Module 4 ───────────────────────────────────────────────────────────────
  'sd-cache-layers': () =>
    buildSvg('sd-cache-layers', 'Multi-Tier Caching Stack: Browser -> CDN -> Gateway -> App -> DB', {
      boxes: [
        { x: 18, y: 84, w: 120, h: 64, title: '1. Browser Cache', sub: '0ms Memory / ETag', tone: 'slate' },
        { x: 160, y: 84, w: 122, h: 64, title: '2. CDN Edge', sub: '15ms Static & Geo', tone: 'cyan' },
        { x: 304, y: 84, w: 128, h: 64, title: '3. Local L1 Heap', sub: '<0.1ms Tiny hot keys', tone: 'violet' },
        { x: 454, y: 84, w: 134, h: 64, title: '4. Redis L2 Shard', sub: '1ms Shared fleet cache', tone: 'amber' },
        { x: 610, y: 84, w: 132, h: 64, title: '5. DB Buffer Pool', sub: 'Page cache -> SSD', tone: 'emerald' },
        { x: 18, y: 180, w: 724, h: 52, title: 'Cache Eviction & Cost Funnel', sub: 'Each earlier tier sheds 80-95% of downstream traffic while shrinking tail P99 latency', tone: 'indigo' },
      ],
      arrows: [
        { x1: 138, y1: 116, x2: 160, y2: 116 },
        { x1: 282, y1: 116, x2: 304, y2: 116 },
        { x1: 432, y1: 116, x2: 454, y2: 116 },
        { x1: 588, y1: 116, x2: 610, y2: 116 },
      ],
    }),

  'sd-caching-patterns': () =>
    buildSvg('sd-caching-patterns', 'Cache-Aside, Write-Through/Behind & Singleflight Stampede Lock', {
      boxes: [
        { x: 20, y: 98, w: 126, h: 62, title: 'App Service', sub: 'Read / Mutate key', tone: 'indigo' },
        { x: 194, y: 50, w: 170, h: 58, title: 'Redis L2 Cache', sub: 'Hit (<1ms) + Jitter TTL', tone: 'amber' },
        { x: 194, y: 148, w: 170, h: 62, title: 'Singleflight Coalesce', sub: '1 DB miss per key lock', tone: 'violet' },
        { x: 422, y: 50, w: 160, h: 58, title: 'Write-Through Sync', sub: 'Strong cache + DB write', tone: 'cyan' },
        { x: 422, y: 148, w: 160, h: 62, title: 'Write-Behind Async', sub: 'Batch flush, risk loss', tone: 'rose' },
        { x: 614, y: 92, w: 126, h: 76, title: 'Primary Database', sub: 'Shielded from storm', tone: 'emerald' },
      ],
      arrows: [
        { x1: 146, y1: 114, x2: 194, y2: 79, label: 'Get/Set' },
        { x1: 146, y1: 142, x2: 194, y2: 176, label: 'Miss' },
        { x1: 364, y1: 79, x2: 422, y2: 79 },
        { x1: 364, y1: 179, x2: 422, y2: 179 },
        { x1: 582, y1: 86, x2: 614, y2: 118 },
        { x1: 582, y1: 176, x2: 614, y2: 144 },
      ],
    }),

  // ─── Module 5 ───────────────────────────────────────────────────────────────
  'sd-async-queues': () =>
    buildSvg('sd-async-queues', 'Partitioned Event Streams, Backpressure & Dead-Letter Queues', {
      boxes: [
        { x: 20, y: 96, w: 120, h: 62, title: 'API Producers', sub: 'Ack in <10ms', tone: 'indigo' },
        { x: 184, y: 66, w: 168, h: 122, title: 'Kafka / Broker Log', sub: 'P0 | P1 | P2 Partitions', tone: 'amber' },
        { x: 404, y: 56, w: 155, h: 58, title: 'Consumer Group', sub: 'Bounded pool + lag SLA', tone: 'emerald' },
        { x: 404, y: 146, w: 155, h: 58, title: 'Backpressure / 429', sub: 'Pause poll + rate cap', tone: 'cyan' },
        { x: 602, y: 56, w: 138, h: 58, title: 'Idempotent Sink', sub: 'Exactly-once effect', tone: 'violet' },
        { x: 602, y: 146, w: 138, h: 58, title: 'Dead-Letter Queue', sub: 'Poison pill alerts', tone: 'rose' },
      ],
      arrows: [
        { x1: 140, y1: 127, x2: 184, y2: 127, label: 'Publish' },
        { x1: 352, y1: 96, x2: 404, y2: 85, label: 'Consume' },
        { x1: 559, y1: 85, x2: 602, y2: 85, label: 'Commit' },
        { x1: 482, y1: 114, x2: 482, y2: 146, dashed: true },
        { x1: 559, y1: 175, x2: 602, y2: 175, label: '3x Retry' },
      ],
    }),

  'sd-unique-id-generators': () =>
    buildSvg('sd-unique-id-generators', 'Distributed 64-Bit Snowflake ID Layout vs ULID & Ticket Server', {
      zones: [
        { x: 18, y: 40, w: 724, h: 98, label: 'Snowflake 64-Bit Time-Sortable Layout (4096 IDs/ms per node)', tone: 'indigo' },
      ],
      boxes: [
        { x: 32, y: 68, w: 80, h: 54, title: '1 bit', sub: 'Sign = 0', tone: 'slate' },
        { x: 122, y: 68, w: 235, h: 54, title: '41 bits: Epoch Timestamp ms', sub: '~69 years monotonic window', tone: 'indigo' },
        { x: 367, y: 68, w: 180, h: 54, title: '10 bits: DC + Worker', sub: '1,024 nodes (zero lock)', tone: 'cyan' },
        { x: 557, y: 68, w: 170, h: 54, title: '12 bits: Sequence', sub: '4,096 / ms / node', tone: 'emerald' },
        { x: 24, y: 160, w: 222, h: 72, title: 'ULID (128-bit Base32)', sub: '48b ms + 80b random; zero worker coord', tone: 'violet' },
        { x: 268, y: 160, w: 222, h: 72, title: 'Flickr Ticket Server', sub: 'Odd/even DB auto_inc pairs; easy setup', tone: 'amber' },
        { x: 512, y: 160, w: 226, h: 72, title: 'NTP Clock Drift Guard', sub: 'Wait out tiny drift, reject large jump', tone: 'rose' },
      ],
    }),

  'sd-sagas-outbox': () =>
    buildSvg('sd-sagas-outbox', 'Transactional Outbox + CDC + Orchestrated Saga Compensation', {
      boxes: [
        { x: 20, y: 86, w: 152, h: 76, title: 'Order Service DB', sub: 'Atomic Tx: Order + Outbox', tone: 'indigo' },
        { x: 212, y: 94, w: 128, h: 60, title: 'Debezium CDC', sub: 'Reads WAL reliably', tone: 'amber' },
        { x: 380, y: 94, w: 136, h: 60, title: 'Saga Orchestrator', sub: 'Kafka event bus', tone: 'violet' },
        { x: 556, y: 46, w: 184, h: 54, title: '1. Reserve Inventory', sub: 'Idempotency key check', tone: 'emerald' },
        { x: 556, y: 112, w: 184, h: 54, title: '2. Charge Payment', sub: 'Fails -> trigger rollback', tone: 'cyan' },
        { x: 556, y: 178, w: 184, h: 56, title: 'Compensating Tx', sub: 'Release stock + cancel order', tone: 'rose' },
      ],
      arrows: [
        { x1: 172, y1: 124, x2: 212, y2: 124, label: 'WAL' },
        { x1: 340, y1: 124, x2: 380, y2: 124 },
        { x1: 516, y1: 108, x2: 556, y2: 73 },
        { x1: 516, y1: 126, x2: 556, y2: 139 },
        { x1: 516, y1: 142, x2: 556, y2: 205, dashed: true, label: 'Undo' },
      ],
    }),

  // ─── Module 6 ───────────────────────────────────────────────────────────────
  'sd-resiliency-patterns': () =>
    buildSvg('sd-resiliency-patterns', 'Circuit Breaker State Machine, Bulkhead Pools & Jittered Retries', {
      boxes: [
        { x: 20, y: 96, w: 134, h: 62, title: 'Client + Deadline', sub: 'Retry w/ Full Jitter', tone: 'indigo' },
        { x: 188, y: 96, w: 146, h: 62, title: 'Bulkhead Pool', sub: 'Isolated per-dep cap', tone: 'cyan' },
        { x: 374, y: 50, w: 158, h: 56, title: 'CLOSED (Healthy)', sub: 'Forward & meter errors', tone: 'emerald' },
        { x: 572, y: 50, w: 164, h: 56, title: 'OPEN (Fail-Fast)', sub: 'Return cached fallback', tone: 'rose' },
        { x: 468, y: 156, w: 172, h: 58, title: 'HALF-OPEN Probe', sub: 'Send 1-N canary probes', tone: 'amber' },
      ],
      arrows: [
        { x1: 154, y1: 127, x2: 188, y2: 127 },
        { x1: 334, y1: 112, x2: 374, y2: 80 },
        { x1: 532, y1: 78, x2: 572, y2: 78, label: 'Err >50%' },
        { x1: 654, y1: 106, x2: 580, y2: 156, label: 'Cooldown' },
        { x1: 495, y1: 156, x2: 448, y2: 106, label: 'Pass' },
      ],
    }),

  'sd-monolith-vs-microservices': () =>
    buildSvg('sd-monolith-vs-microservices', 'Strangler Fig Migration, Sidecar Mesh & CQRS Separation', {
      boxes: [
        { x: 20, y: 96, w: 132, h: 62, title: 'Strangler Proxy', sub: 'Gradual % traffic shift', tone: 'indigo' },
        { x: 192, y: 46, w: 158, h: 54, title: 'Legacy Monolith', sub: 'Carved down over time', tone: 'slate' },
        { x: 192, y: 144, w: 158, h: 64, title: 'Service + Envoy Pod', sub: 'mTLS & telemetry sidecar', tone: 'violet' },
        { x: 396, y: 46, w: 156, h: 58, title: 'CQRS Write DB', sub: 'Commands + invariants', tone: 'emerald' },
        { x: 396, y: 146, w: 156, h: 62, title: 'Event Projection', sub: 'Async read view sync', tone: 'amber' },
        { x: 588, y: 84, w: 152, h: 90, title: 'Etcd / Raft Lock', sub: 'Fencing tokens prevent stale leader split-brain', tone: 'rose' },
      ],
      arrows: [
        { x1: 152, y1: 112, x2: 192, y2: 73, dashed: true },
        { x1: 152, y1: 140, x2: 192, y2: 176, label: 'Route' },
        { x1: 350, y1: 158, x2: 396, y2: 78 },
        { x1: 474, y1: 104, x2: 474, y2: 146, label: 'Events' },
      ],
    }),

  'sd-security-patterns': () =>
    buildSvg('sd-security-patterns', 'OAuth2 Federated Identity, Gatekeeper Proxy & S3 Valet Key', {
      boxes: [
        { x: 20, y: 98, w: 120, h: 64, title: 'Client App', sub: 'PKCE + Bearer JWT', tone: 'slate' },
        { x: 176, y: 46, w: 152, h: 56, title: 'OAuth2 / OIDC IdP', sub: 'Issues short JWTs', tone: 'violet' },
        { x: 176, y: 146, w: 152, h: 64, title: 'Gatekeeper Proxy', sub: 'JWKS verify + WAF', tone: 'indigo' },
        { x: 382, y: 146, w: 162, h: 64, title: 'API Issues Valet Key', sub: '60s Presigned S3 URL', tone: 'amber' },
        { x: 584, y: 146, w: 156, h: 64, title: 'Private S3 Bucket', sub: 'Zero app proxy load', tone: 'emerald' },
        { x: 382, y: 46, w: 358, h: 56, title: 'Least-Privilege & Zero-Trust Mesh', sub: 'Scoped claims + mTLS service identity + secret rotation', tone: 'rose' },
      ],
      arrows: [
        { x1: 140, y1: 114, x2: 176, y2: 74, label: 'Login' },
        { x1: 140, y1: 142, x2: 176, y2: 178, label: 'JWT' },
        { x1: 328, y1: 178, x2: 382, y2: 178 },
        { x1: 544, y1: 178, x2: 584, y2: 178, label: 'Direct PUT' },
      ],
    }),

  // ─── Module 7: Case Studies ─────────────────────────────────────────────────
  'sd-case-url-shortener': () =>
    buildSvg('sd-case-url-shortener', 'URL Shortener (TinyURL): 100:1 Read Redirect & Base62 Pipeline', {
      boxes: [
        { x: 20, y: 50, w: 125, h: 54, title: 'Write Client', sub: 'POST /shorten', tone: 'indigo' },
        { x: 20, y: 146, w: 125, h: 54, title: 'Read Client', sub: 'GET /:code (100x)', tone: 'cyan' },
        { x: 188, y: 46, w: 168, h: 62, title: 'ID Gen + Base62', sub: 'Snowflake / KGS 7-char', tone: 'violet' },
        { x: 188, y: 146, w: 168, h: 58, title: 'Redis + CDN Edge', sub: '302 Redirect (<10ms)', tone: 'amber' },
        { x: 404, y: 92, w: 158, h: 66, title: 'URL Mapping DB', sub: 'Hash partition on code', tone: 'emerald' },
        { x: 598, y: 146, w: 142, h: 58, title: 'Async Analytics', sub: 'Kafka click log', tone: 'slate' },
      ],
      arrows: [
        { x1: 145, y1: 77, x2: 188, y2: 77 },
        { x1: 145, y1: 175, x2: 188, y2: 175 },
        { x1: 356, y1: 77, x2: 404, y2: 112 },
        { x1: 356, y1: 175, x2: 404, y2: 138, label: 'Miss' },
        { x1: 356, y1: 184, x2: 598, y2: 184, dashed: true, label: '302 Click Event' },
      ],
    }),

  'sd-case-notification-pipeline': () =>
    buildSvg('sd-case-notification-pipeline', 'Distributed Notification Engine: Priority Queues & Channel Workers', {
      boxes: [
        { x: 18, y: 94, w: 126, h: 64, title: 'Notify API', sub: 'Dedupe + User Prefs', tone: 'indigo' },
        { x: 186, y: 44, w: 154, h: 50, title: 'P0 OTP / Security', sub: 'Dedicated fast queue', tone: 'rose' },
        { x: 186, y: 106, w: 154, h: 50, title: 'P1 Transactional', sub: 'Partitioned Kafka', tone: 'amber' },
        { x: 186, y: 168, w: 154, h: 50, title: 'P2 Marketing', sub: 'Rate-capped batch', tone: 'slate' },
        { x: 384, y: 94, w: 158, h: 64, title: 'Template Workers', sub: 'Locale render + DND', tone: 'violet' },
        { x: 586, y: 46, w: 154, h: 50, title: 'APNs / FCM Push', sub: 'Provider failover', tone: 'emerald' },
        { x: 586, y: 108, w: 154, h: 50, title: 'SES Email / Twilio', sub: 'Backoff + webhooks', tone: 'cyan' },
        { x: 586, y: 170, w: 154, h: 50, title: 'Audit Log + DLQ', sub: 'Idempotent ledger', tone: 'slate' },
      ],
      arrows: [
        { x1: 144, y1: 110, x2: 186, y2: 69 },
        { x1: 144, y1: 126, x2: 186, y2: 131 },
        { x1: 144, y1: 142, x2: 186, y2: 193 },
        { x1: 340, y1: 69, x2: 384, y2: 112 },
        { x1: 340, y1: 131, x2: 384, y2: 126 },
        { x1: 542, y1: 110, x2: 586, y2: 71 },
        { x1: 542, y1: 128, x2: 586, y2: 133 },
        { x1: 542, y1: 144, x2: 586, y2: 195 },
      ],
    }),

  'sd-case-realtime-chat': () =>
    buildSvg('sd-case-realtime-chat', 'Real-Time Chat: Stateful WebSocket Gateways, Pub/Sub & Sync', {
      boxes: [
        { x: 18, y: 92, w: 116, h: 64, title: 'Sender App', sub: 'Persistent WS conn', tone: 'indigo' },
        { x: 166, y: 92, w: 140, h: 64, title: 'Chat Gateway A', sub: 'L7 sticky WS state', tone: 'cyan' },
        { x: 344, y: 44, w: 156, h: 58, title: 'Chat Service', sub: 'Assign Snowflake seq', tone: 'violet' },
        { x: 344, y: 146, w: 156, h: 64, title: 'Presence + Session', sub: 'Redis heartbeats -> GW', tone: 'amber' },
        { x: 542, y: 44, w: 196, h: 58, title: 'Cassandra Message DB', sub: 'Partition: channel_id', tone: 'emerald' },
        { x: 542, y: 146, w: 196, h: 64, title: 'Recipient GW or Push', sub: 'WS fan-out / Offline FCM', tone: 'rose' },
      ],
      arrows: [
        { x1: 134, y1: 124, x2: 166, y2: 124, label: 'WSS' },
        { x1: 306, y1: 108, x2: 344, y2: 73 },
        { x1: 306, y1: 140, x2: 344, y2: 178 },
        { x1: 500, y1: 73, x2: 542, y2: 73, label: 'Persist' },
        { x1: 500, y1: 178, x2: 542, y2: 178, label: 'Pub/Sub' },
      ],
    }),

  'sd-case-feed-fanout': () =>
    buildSvg('sd-case-feed-fanout', 'News Feed System: Push Fan-Out on Write + Celebrity Pull Hybrid', {
      boxes: [
        { x: 18, y: 96, w: 122, h: 62, title: 'Author Post', sub: 'Write Post DB + Media', tone: 'indigo' },
        { x: 174, y: 96, w: 146, h: 62, title: 'Fan-Out Fork', sub: 'Follower count check', tone: 'violet' },
        { x: 368, y: 44, w: 178, h: 58, title: 'Normal (<10k): Push', sub: 'Async push IDs to Redis', tone: 'emerald' },
        { x: 368, y: 148, w: 178, h: 58, title: 'Celebrity: Pull Only', sub: 'Skip millions of writes', tone: 'amber' },
        { x: 588, y: 84, w: 154, h: 86, title: 'Timeline Reader', sub: 'Merge prebuilt feed + celeb cache + rank', tone: 'cyan' },
      ],
      arrows: [
        { x1: 140, y1: 127, x2: 174, y2: 127 },
        { x1: 320, y1: 112, x2: 368, y2: 73, label: 'Push' },
        { x1: 320, y1: 142, x2: 368, y2: 177, label: 'Pull' },
        { x1: 546, y1: 73, x2: 588, y2: 112 },
        { x1: 546, y1: 177, x2: 588, y2: 142 },
      ],
    }),

  'sd-case-youtube-storage': () =>
    buildSvg('sd-case-youtube-storage', 'YouTube / Cloud Storage: Chunked Upload, DAG Transcoding & ABR CDN', {
      boxes: [
        { x: 18, y: 92, w: 120, h: 64, title: 'Creator Upload', sub: '5MB S3 chunks + ETag', tone: 'indigo' },
        { x: 172, y: 46, w: 152, h: 56, title: 'Upload + Metadata', sub: 'Resumable URL + DB', tone: 'slate' },
        { x: 172, y: 144, w: 152, h: 62, title: 'S3 Raw GOP Split', sub: 'Independent video GOPs', tone: 'emerald' },
        { x: 368, y: 92, w: 166, h: 64, title: 'DAG Transcoders', sub: '240p/720p/4K HLS+DASH', tone: 'violet' },
        { x: 576, y: 92, w: 164, h: 64, title: 'Global CDN Edge', sub: 'ABR smooth bitrate', tone: 'cyan' },
        { x: 368, y: 186, w: 372, h: 46, title: 'Content Dedupe (Block Hash) + Hot Video Edge Caching', sub: 'Only changed chunks re-uploaded; top 20% videos stay hot on CDN SSDs', tone: 'amber' },
      ],
      arrows: [
        { x1: 138, y1: 108, x2: 172, y2: 74 },
        { x1: 138, y1: 140, x2: 172, y2: 175, label: 'PUT' },
        { x1: 324, y1: 175, x2: 368, y2: 134, label: 'Encode' },
        { x1: 534, y1: 124, x2: 576, y2: 124, label: 'HLS' },
      ],
    }),

  'sd-case-payment-ledger': () =>
    buildSvg('sd-case-payment-ledger', 'Payment System & Double-Entry Ledger with Idempotency & Reconciliation', {
      boxes: [
        { x: 18, y: 94, w: 126, h: 64, title: 'Checkout Client', sub: 'UUID Idempotency-Key', tone: 'indigo' },
        { x: 180, y: 94, w: 150, h: 64, title: 'Pay Orchestrator', sub: 'Atomic key lock + state', tone: 'violet' },
        { x: 372, y: 44, w: 162, h: 56, title: 'PSP Gateway', sub: 'Stripe / Adyen / CardNet', tone: 'cyan' },
        { x: 372, y: 148, w: 162, h: 62, title: 'Double-Entry DB', sub: 'Debit Buyer / Credit Payee', tone: 'emerald' },
        { x: 578, y: 44, w: 162, h: 56, title: 'Ledger Invariant', sub: 'SUM(Debits) == Credits', tone: 'amber' },
        { x: 578, y: 148, w: 162, h: 62, title: 'Daily Reconcile', sub: 'Settlement match + alert', tone: 'rose' },
      ],
      arrows: [
        { x1: 144, y1: 126, x2: 180, y2: 126, label: 'Retry-Safe' },
        { x1: 330, y1: 112, x2: 372, y2: 72, label: 'Auth' },
        { x1: 330, y1: 142, x2: 372, y2: 178, label: 'Post Tx' },
        { x1: 534, y1: 178, x2: 578, y2: 178, label: 'T+1 File' },
        { x1: 534, y1: 72, x2: 578, y2: 72, dashed: true },
      ],
    }),
};

export function getSystemDesignDiagramSvg(conceptId: string): string {
  const builder = DIAGRAM_BUILDERS[conceptId];
  return builder ? builder() : '';
}
