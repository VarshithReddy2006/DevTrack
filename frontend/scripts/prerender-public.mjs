import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const distDir = path.resolve(__dirname, '../dist');
const templatePath = path.join(distDir, 'index.html');

if (!fs.existsSync(templatePath)) {
  console.error('[prerender-public] Missing dist/index.html');
  process.exit(1);
}

const template = fs.readFileSync(templatePath, 'utf8');

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ROUTES = [
  {
    route: '/',
    title: 'DevTrack — All-in-One Developer Progress, DSA & Career Tracker',
    description:
      'Track DSA across LeetCode, Codeforces, and CodeChef, master System Design & Core CS, ship milestone projects, get no-spoiler Pluto AI hints, and audit your ATS resume in one studio.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>DevTrack — One path from learning to System Fluency</h1>
        <p>DevTrack is an all-in-one developer progress tracker for DSA, LeetCode, Codeforces, CodeChef, System Design, Core CS, milestone coding projects, Pluto AI no-spoiler hints, and ATS resume audits.</p>
        <section>
          <h2>Core Capabilities</h2>
          <ul>
            <li>24-Topic DSA V2 Curriculum &amp; automated LeetCode, Codeforces, CodeChef, and GitHub sync</li>
            <li>Pluto AI no-spoiler engineering tutor grounded in your progress</li>
            <li>Linear System Design, Operating Systems, DBMS, Computer Networks, and OOPs concept flows</li>
            <li>Milestone project boards and shareable engineering portfolio proof</li>
            <li>5-Axis Readiness scoring and ATS resume audits</li>
          </ul>
        </section>
        <nav aria-label="Public pages">
          <a href="/about">About</a> · <a href="/docs">Docs</a> · <a href="/blog">Engineering Journal</a> · <a href="/careers">Careers</a>
        </nav>
      </main>`,
  },
  {
    route: '/about',
    title: 'About DevTrack — Engineering Progress & Career Readiness Studio',
    description:
      'Learn how DevTrack unifies DSA mastery, Core CS concept flows, milestone project tracking, and ATS resume audits into one focused workspace for software engineers.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>About DevTrack — Closing the distance between learning and real engineering</h1>
        <p>DevTrack replaces scattered playlists, spreadsheets, and disconnected trackers with one calm studio connecting DSA mastery, Core CS, project milestones, and ATS-calibrated resumes.</p>
      </main>`,
  },
  {
    route: '/docs',
    title: 'DOCUMENTATION — DevTrack',
    description:
      'Reference guides covering DSA V2 tracking, LeetCode/Codeforces/CodeChef sync, Pluto AI, Project milestones, and ATS career readiness diagnostics.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>DevTrack Documentation</h1>
        <p>Reference guides for connecting LeetCode, Codeforces, CodeChef, and GitHub, tracking the 24-topic DSA V2 curriculum, using Pluto AI No-Spoiler Hint Mode, and running ATS resume audits.</p>
      </main>`,
  },
  {
    route: '/blog',
    title: 'Engineering Journal — DevTrack',
    description:
      'Essays on linear concept flows, deliberate deep-work sprints, verifiable coding project proof, and first-principles System Design & Core CS preparation.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>DevTrack Engineering Journal</h1>
        <ul>
          <li><a href="/blog/linear-concept-flows-vs-tutorial-hopping">Why Linear Concept Flows Outperform Tutorial Hopping</a></li>
          <li><a href="/blog/structuring-deep-work-sprints-for-engineers">Structuring Deep-Work Sprints for Engineers</a></li>
          <li><a href="/blog/turning-side-projects-into-verifiable-proof">Turning Side Projects Into Verifiable Proof</a></li>
          <li><a href="/blog/first-principles-system-design-and-core-cs">Preparing for Systems &amp; Core CS Interviews from First Principles</a></li>
        </ul>
      </main>`,
  },
  {
    route: '/blog/linear-concept-flows-vs-tutorial-hopping',
    title: 'Why Linear Concept Flows Outperform Tutorial Hopping — DevTrack Journal',
    description:
      'Structured, sequential mastery replaces scattered playlists with coherent mental models that hold under technical scrutiny.',
    type: 'article',
    bodyHtml: `
      <main>
        <h1>Why Linear Concept Flows Outperform Tutorial Hopping</h1>
        <p>Structured, sequential mastery replaces scattered playlists with coherent mental models that hold under technical scrutiny.</p>
      </main>`,
  },
  {
    route: '/blog/structuring-deep-work-sprints-for-engineers',
    title: 'Structuring Deep-Work Sprints for Engineers — DevTrack Journal',
    description:
      'Protecting uninterrupted synthesis blocks with tactile rituals, calm acoustics, and explicit micro-goals that compound clarity.',
    type: 'article',
    bodyHtml: `
      <main>
        <h1>Structuring Deep-Work Sprints for Engineers</h1>
        <p>Protecting uninterrupted synthesis blocks with tactile rituals, calm acoustics, and explicit micro-goals that compound clarity.</p>
      </main>`,
  },
  {
    route: '/blog/turning-side-projects-into-verifiable-proof',
    title: 'Turning Side Projects Into Verifiable Proof — DevTrack Journal',
    description:
      'Transforming half-finished repositories into documented engineering artifacts with clear milestones, architecture notes, and measurable outcomes.',
    type: 'article',
    bodyHtml: `
      <main>
        <h1>Turning Side Projects Into Verifiable Proof</h1>
        <p>Transforming half-finished repositories into documented engineering artifacts with clear milestones, architecture notes, and measurable outcomes.</p>
      </main>`,
  },
  {
    route: '/blog/first-principles-system-design-and-core-cs',
    title: 'Preparing for Systems & Core CS Interviews from First Principles — DevTrack Journal',
    description:
      'Connecting OS internals, database engines, and network protocols to real distributed system trade-offs.',
    type: 'article',
    bodyHtml: `
      <main>
        <h1>Preparing for Systems &amp; Core CS Interviews from First Principles</h1>
        <p>Connecting OS internals, database engines, and network protocols to real distributed system trade-offs.</p>
      </main>`,
  },
  {
    route: '/careers',
    title: 'Careers — DevTrack',
    description:
      'Join DevTrack to build calm, high-craft infrastructure for developer learning, DSA readiness, and engineering career proof.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>Careers at DevTrack</h1>
        <p>Building calm infrastructure for lifelong technical craft.</p>
      </main>`,
  },
  {
    route: '/contact',
    title: 'Contact — DevTrack',
    description: 'Reach out to the DevTrack team for product inquiries, partnerships, or engineering roles.',
    type: 'website',
    bodyHtml: `
      <main>
        <h1>Contact DevTrack</h1>
        <p>Reach out to the DevTrack team for product inquiries, partnerships, or engineering roles.</p>
      </main>`,
  },
];

for (const page of ROUTES) {
  const canonical = `https://dev-track.app${page.route === '/' ? '/' : page.route}`;
  let html = template;

  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${escapeHtml(page.title)}</title>`);
  html = html.replace(
    /<meta\s+name="description"[\s\S]*?content="[^"]*"\s*\/>/,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
  );
  html = html.replace(
    /<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/,
    `<link rel="canonical" href="${canonical}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:type"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:type" content="${page.type}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:url" content="${canonical}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
  );
  html = html.replace(
    /<meta\s+property="og:description"[\s\S]*?content="[^"]*"\s*\/>/,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
  );
  html = html.replace(
    /<meta\s+name="twitter:description"[\s\S]*?content="[^"]*"\s*\/>/,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
  );
  html = html.replace(
    '<div id="root"></div>',
    `<div id="root">${page.bodyHtml.trim()}</div>`,
  );

  const outPath =
    page.route === '/'
      ? templatePath
      : path.join(distDir, page.route.replace(/^\//, ''), 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf8');
}

console.log(`[prerender-public] Emitted ${ROUTES.length} static SEO/GEO HTML routes into dist/.`);
