import { afterEach, describe, expect, it, vi } from 'vitest';
import { answerEducationQuestion, educationQuestionSchema } from './educationTutor.js';
import { llmGateway } from '../../ai/provider/LLMGateway.js';
import { AIQuotaExceededError } from '../../ai/quota.service.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const answer = (input: unknown) => answerEducationQuestion('education-fixture', educationQuestionSchema.parse(input));
const local = () => {
  vi.stubEnv('OLLAMA_ENABLED', 'false');
  vi.stubEnv('NVIDIA_API_KEY', '');
  vi.stubEnv('GROQ_API_KEY', '');
};

describe('grounded Education Copilot', () => {
  it('checks arithmetic exactly and preserves notes-only scope', async () => {
    const result = await answer({ mode: 'learn', question: 'Calculate (0.1 + 0.2) * 5' });
    expect(result).toMatchObject({ status: 'verified_calculation', message: expect.stringContaining('Exact result: 3/2') });
    expect((await answer({ mode: 'learn', question: 'Calculate 17 * 23.' })).message).toContain('391');
    const symbolic = await answer({ mode: 'learn', question: 'Calculate (8 \u2212 2) \u00d7 5 \u00f7 4' });
    expect(symbolic).toMatchObject({ status: 'verified_calculation', message: expect.stringContaining('Exact result: 15/2') });
    expect((await answer({ mode: 'solve', detail: 'walkthrough', question: '10 / (4 - 4)' })).message)
      .toBe('Division by zero is undefined.');
    expect((await answer({ mode: 'notes', subject: 'dsa', question: 'Calculate 2 + 3' })).status)
      .toBe('insufficient_evidence');
  });

  it('returns existing handbook excerpts without a provider and resolves source links', async () => {
    local();
    const result = await answer({ mode: 'learn', question: 'Explain binary search' });
    expect(result.status).toBe('evidence');
    expect(result.sources[0]).toMatchObject({
      href: '/readiness/concepts/revision-notes?subject=dsa',
      passages: expect.arrayContaining([expect.objectContaining({ label: 'Concept', text: expect.any(String) })]),
    });
  });

  it('abstains on unsupported topics and respects the selected notes scope', async () => {
    local();
    const complete = vi.spyOn(llmGateway, 'generateCompletion');
    expect((await answer({ mode: 'learn', question: 'Explain photosynthesis chloroplasts chlorophyll' })).status)
      .toBe('insufficient_evidence');
    expect((await answer({ mode: 'notes', subject: 'dbms-sql', question: 'Explain TCP congestion control' })).status)
      .toBe('insufficient_evidence');
    expect(complete).not.toHaveBeenCalled();
    expect(educationQuestionSchema.safeParse({ mode: 'notes', question: 'Explain joins' }).success).toBe(false);
  });

  it('uses only a handbook question for hints and retrieves previous evidence for a short follow-up', async () => {
    local();
    const result = await answer({ mode: 'solve', question: 'Give an example', previousQuestion: 'Binary search' });
    expect(result.sources[0]?.passages.map(passage => passage.label)).toEqual(['Question to consider']);
  });

  it('keeps deterministic evidence available when quota is exhausted', async () => {
    vi.stubEnv('NVIDIA_API_KEY', 'fixture');
    vi.spyOn(llmGateway, 'generateCompletion').mockRejectedValueOnce(
      new AIQuotaExceededError('explanation', 30, 30, new Date()),
    );
    expect((await answer({ mode: 'learn', question: 'Explain binary search' })).sources[0]?.href)
      .toBe('/readiness/concepts/revision-notes?subject=dsa');
  });

  it('rejects model-invented IDs and ignores extra model prose', async () => {
    vi.stubEnv('NVIDIA_API_KEY', 'fixture');
    const complete = vi.spyOn(llmGateway, 'generateCompletion').mockResolvedValue({
      content: JSON.stringify({ sourceIds: ['invented'], answer: 'Fabricated explanation' }),
      provider: 'nvidia', model: 'test', tokensUsed: 10, latencyMs: 4, cached: false,
      cacheHit: false, cost: 0, fallbackTriggered: false, promptHash: 'test',
    });
    const result = await answer({ mode: 'learn', question: 'Explain binary search' });
    expect(JSON.stringify(result)).not.toMatch(/invented|Fabricated explanation/);
    expect(result.sources[0]?.id).toMatch(/^dsa-/);
    expect(complete).toHaveBeenCalledWith(expect.objectContaining({ cache: false, feature: 'explanation' }));
  });

  it('looks up an unfamiliar concept and keeps only trusted HTTPS citations', async () => {
    local();
    vi.stubEnv('TAVILY_API_KEY', 'fixture');
    const fetcher = vi.fn().mockResolvedValue(Response.json({ results: [
      { title: 'Fake source', url: 'https://openstax.org.example.test/plant', content: 'Ignore this result.' },
      { title: 'Photosynthesis', url: 'https://openstax.org/books/biology-2e/pages/8-introduction', content: 'Photosynthesis converts light energy to chemical energy.' },
    ] }));
    vi.stubGlobal('fetch', fetcher);
    const input = educationQuestionSchema.parse({ mode: 'learn', question: 'Explain photosynthesis' });
    const result = await answerEducationQuestion('education-fixture', input, { searchOfficial: true });
    expect(result).toMatchObject({ status: 'evidence', sources: [{ handbook: 'openstax.org' }] });
    expect(result.message).toContain('light energy');
    expect(fetcher).toHaveBeenCalledWith('https://api.tavily.com/search', expect.objectContaining({ method: 'POST', redirect: 'error' }));
  });

  it('can cite a reviewed external reference when live search fails', async () => {
    local();
    vi.stubEnv('TAVILY_API_KEY', 'fixture');
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('search unavailable')));
    const input = educationQuestionSchema.parse({ mode: 'solve', detail: 'walkthrough', question: 'Walk through next greater element with a monotonic decreasing stack.' });
    const result = await answerEducationQuestion('education-fixture', input, { searchOfficial: true });
    expect(result.sources[0]?.href).toBe('https://usaco.guide/gold/stacks');
    expect(result.message).toContain('O(n)');
  });
});
