import { z } from 'zod';
import type { CopilotSource } from '../../../db/models/aiConversation.model.js';

export type EducationEvidence = CopilotSource & { passages: { label: string; text: string }[] };

const officialDomains = [
  'docs.python.org', 'developer.mozilla.org', 'nodejs.org', 'typescriptlang.org', 'react.dev',
  'docs.oracle.com', 'docs.github.com', 'postgresql.org', 'mongodb.com', 'sqlite.org', 'kubernetes.io',
  'docs.docker.com', 'rfc-editor.org', 'ietf.org', 'w3.org', 'nist.gov', 'ocw.mit.edu', 'csail.mit.edu',
  'openstax.org', 'khanacademy.org', 'usaco.guide', 'leetcode.com',
];

// Reviewed summaries keep common questions grounded even when web search is unavailable.
const references = [
  {
    id: 'reference-monotonic-stack',
    match: /\b(?:monotonic (?:\w+ )?stack|next greater element|nearest smaller element)\b/i,
    href: 'https://usaco.guide/gold/stacks',
    handbook: 'USACO Guide',
    title: 'Stacks and nearest elements',
    summary: 'A monotonic stack keeps unresolved indices in order. Scanning left to right for the next strictly greater value, pop while the current value is greater than the value at the top index. The current value is the answer for each popped index. Push the current index and leave any indices still on the stack without an answer at the end. Each index is pushed once and popped at most once, so runtime is O(n) and auxiliary space is O(n).',
    hint: 'Think about which earlier indices can be resolved as soon as the current value is larger than the top of the stack.',
  },
  {
    id: 'reference-binary-search',
    match: /\b(?:binary search(?! tree)|bisection|bisect_(?:left|right))\b/i,
    href: 'https://docs.python.org/3/library/bisect.html',
    handbook: 'Python documentation',
    title: 'Array bisection',
    summary: 'Binary search compares a target with the midpoint of a sorted range and discards the half that cannot contain it. Each step halves the remaining range, yielding O(log n) comparisons. For insertion points, bisect_left finds the position before equal values and bisect_right finds the position after them. Check equality separately if the goal is to find a matching element.',
    hint: 'Use the sorted order to decide which half to keep after comparing the target with the midpoint.',
  },
  {
    id: 'reference-bfs',
    match: /\b(?:level[- ]order|breadth[- ]first(?: search| traversal)?|bfs)\b/i,
    href: 'https://ocw.mit.edu/courses/6-006-introduction-to-algorithms-spring-2020/resources/lecture-notes/',
    handbook: 'MIT OpenCourseWare',
    title: 'Introduction to Algorithms · Breadth-First Search',
    summary: 'Breadth-first search processes nodes in increasing distance from the start. A FIFO queue preserves that order. In a graph, mark a vertex as discovered when it is enqueued. With adjacency lists, each reachable vertex and its outgoing edges are examined once, taking O(V + E) time. A tree level-order traversal visits each node once in O(N) time.',
    hint: 'Choose a data structure that processes the earliest discovered node first.',
  },
];

const searchResponse = z.object({ results: z.array(z.unknown()) });
const searchResult = z.object({ title: z.string(), url: z.string(), content: z.string() });

function trustedUrl(value: string): URL | undefined {
  let url: URL;
  try { url = new URL(value); } catch { return undefined; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return undefined;
  return officialDomains.some(domain => url.hostname === domain || url.hostname.endsWith(`.${domain}`))
    ? url : undefined;
}

export async function findOfficialEducationSources(topic: string, hint: boolean): Promise<EducationEvidence[]> {
  const curated = references.filter(reference => reference.match.test(topic)).map(reference => ({
    id: reference.id, href: reference.href, handbook: reference.handbook, title: reference.title,
    passages: [{ label: hint ? 'Hint' : 'Reference summary', text: hint ? reference.hint : reference.summary }],
  }));

  const key = process.env.TAVILY_API_KEY?.trim();
  // Send the topic, without URLs, email addresses, conversation turns, or profile data.
  const query = topic.replace(/https?:\/\/\S+|[\w.+-]+@[\w.-]+\.[a-z]{2,}/gi, ' ').trim().slice(0, 350);
  if (!key || !query) return curated;

  try {
    const response = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      redirect: 'error',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, search_depth: 'basic', max_results: 4, include_domains: officialDomains, include_answer: false }),
      signal: AbortSignal.timeout(3500),
    });
    if (!response.ok) return curated;
    const { results } = searchResponse.parse(await response.json());
    const seen = new Set(curated.map(source => source.href));
    const live: EducationEvidence[] = [];
    for (const result of results.slice(0, 4)) {
      const parsed = searchResult.safeParse(result);
      if (!parsed.success) continue;
      const { title, url, content } = parsed.data;
      const href = trustedUrl(url);
      if (!href || seen.has(href.href) || !content.trim() || !title.trim()) continue;
      seen.add(href.href);
      live.push({
        id: `official-web-${live.length + 1}`, href: href.href, handbook: href.hostname, title: title.trim().slice(0, 200),
        passages: [{ label: 'Reference excerpt', text: content.trim().slice(0, 1600) }],
      });
    }
    return [...live, ...curated].slice(0, 4);
  } catch {
    return curated;
  }
}
