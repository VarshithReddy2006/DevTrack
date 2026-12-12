const HOST = 'dev-track.app';
const KEY = 'a4f8c2e91b7d40369f2a5e8c1d6b3047';
const KEY_LOCATION = `https://${HOST}/${KEY}.txt`;

const URL_LIST = [
  `https://${HOST}/`,
  `https://${HOST}/about`,
  `https://${HOST}/docs`,
  `https://${HOST}/blog`,
  `https://${HOST}/blog/linear-concept-flows-vs-tutorial-hopping`,
  `https://${HOST}/blog/structuring-deep-work-sprints-for-engineers`,
  `https://${HOST}/blog/turning-side-projects-into-verifiable-proof`,
  `https://${HOST}/blog/first-principles-system-design-and-core-cs`,
  `https://${HOST}/careers`,
  `https://${HOST}/contact`,
  `https://${HOST}/llms.txt`,
  `https://${HOST}/llms-full.txt`,
];

async function main() {
  const res = await fetch('https://api.indexnow.org/indexnow', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
    body: JSON.stringify({
      host: HOST,
      key: KEY,
      keyLocation: KEY_LOCATION,
      urlList: URL_LIST,
    }),
  });

  const text = await res.text();
  console.log(`[indexnow] HTTP ${res.status}${text ? `: ${text}` : ''}`);
  if (!res.ok) {
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('[indexnow] Failed:', err);
  process.exit(1);
});
