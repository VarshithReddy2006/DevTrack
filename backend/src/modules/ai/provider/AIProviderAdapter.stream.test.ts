import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AIProviderAdapter, type AIStreamEvent } from './AIProviderAdapter.js';
import { AIStreamInterruptedError } from './AIStreamInterruptedError.js';

const mocks = vi.hoisted(() => ({ audit: vi.fn() }));

vi.unmock('./AIProviderAdapter.js');
vi.mock('../audit/AIResponseAuditLog.js', () => ({ AIResponseAuditLog: { log: mocks.audit } }));
vi.mock('../../../shared/redis/index.js', () => ({
  getRedisClient: () => ({ status: 'ready', get: vi.fn(), set: vi.fn(), keys: vi.fn().mockResolvedValue([]) }),
}));

const nvidia = vi.fn<typeof fetch>();
const groq = vi.fn<typeof fetch>();
const nvidiaUrl = 'https://integrate.api.nvidia.com/v1/chat/completions';
const groqUrl = 'https://api.groq.com/openai/v1/chat/completions';
const request = { prompt: 'Explain idempotency keys', tenantScope: 'tenant-one', providerPreference: 'nvidia' as const };

const encoder = new TextEncoder();
const dataLine = (payload: unknown) => `data: ${JSON.stringify(payload)}\n\n`;
const textDelta = (content: string) => dataLine({ choices: [{ delta: { content } }] });

/** An NVIDIA-style SSE response whose body arrives in the given raw pieces. */
function sseResponse(pieces: string[], failAfter?: Error): Response {
  let index = 0;
  const body = new ReadableStream<Uint8Array>({
    pull(controller) {
      if (index < pieces.length) {
        controller.enqueue(encoder.encode(pieces[index++]));
      } else if (failAfter) {
        controller.error(failAfter);
      } else {
        controller.close();
      }
    },
  });
  return new Response(body, { status: 200, headers: { 'Content-Type': 'text/event-stream' } });
}

async function collect(stream: AsyncGenerator<AIStreamEvent>) {
  const deltas: string[] = [];
  let done: Extract<AIStreamEvent, { type: 'done' }>['response'] | undefined;
  for await (const event of stream) {
    if (event.type === 'delta') deltas.push(event.delta);
    else done = event.response;
  }
  return { deltas, done };
}

beforeEach(async () => {
  vi.useFakeTimers();
  vi.spyOn(Math, 'random').mockReturnValue(0.5);
  vi.stubEnv('NVIDIA_API_KEY', 'unit-test-key');
  vi.stubEnv('GROQ_API_KEY', 'unit-test-key');
  vi.stubEnv('NVIDIA_CHAT_MODEL', '');
  vi.stubEnv('GROQ_CHAT_MODEL', '');
  vi.stubGlobal('fetch', (input: Parameters<typeof fetch>[0], init?: RequestInit) => {
    if (input === nvidiaUrl) return nvidia(input, init);
    if (input === groqUrl) return groq(input, init);
    throw new Error('Unexpected inference endpoint');
  });
  groq.mockImplementation(async () => sseResponse([
    textDelta('Groq '), textDelta('reply'), dataLine({ choices: [], usage: { total_tokens: 12 } }),
  ]));
  AIProviderAdapter.setCurrentProvider('nvidia');
  await AIProviderAdapter.clear();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe('AIProviderAdapter.streamResponse', () => {
  it('relays NVIDIA deltas in order, even when SSE events are split across network chunks', async () => {
    const whole = textDelta('Hello') + textDelta(', ') + textDelta('world');
    const usage = dataLine({ choices: [], usage: { total_tokens: 21 } });
    // Cut the payload in the middle of an event and in the middle of a JSON string.
    const cut = whole.indexOf('world') - 4;
    nvidia.mockResolvedValue(sseResponse([
      ': keep-alive\n\n', whole.slice(0, cut), whole.slice(cut), usage, 'data: [DONE]\n\n',
    ]));

    const { deltas, done } = await collect(AIProviderAdapter.streamResponse(request));

    expect(deltas).toEqual(['Hello', ', ', 'world']);
    expect(done).toMatchObject({
      content: 'Hello, world', provider: 'nvidia', model: 'meta/llama-3.3-70b-instruct', tokensUsed: 21,
      cached: false, fallbackTriggered: false,
    });
    const [url, init] = nvidia.mock.calls[0]!;
    expect(url).toBe('https://integrate.api.nvidia.com/v1/chat/completions');
    expect(JSON.parse(String(init?.body))).toMatchObject({
      stream: true, messages: [{ role: 'user', content: request.prompt }],
    });
  });

  it('reads a final event that has no trailing newline and estimates tokens without usage', async () => {
    nvidia.mockResolvedValue(sseResponse([textDelta('abcd'), `data: ${JSON.stringify({ choices: [{ delta: { content: 'efgh' } }] })}`]));

    const { deltas, done } = await collect(AIProviderAdapter.streamResponse(request));

    expect(deltas).toEqual(['abcd', 'efgh']);
    expect(done?.tokensUsed).toBe(Math.ceil((request.prompt.length + 8) / 4));
  });

  it('streams Groq through its chat endpoint as plain text', async () => {
    const { deltas, done } = await collect(AIProviderAdapter.streamResponse({ ...request, providerPreference: 'groq' }));

    expect(deltas).toEqual(['Groq ', 'reply']);
    expect(done).toMatchObject({ content: 'Groq reply', provider: 'groq', model: 'qwen/qwen3.8-27b', tokensUsed: 12 });
    expect(JSON.parse(String(groq.mock.calls[0]![1]?.body))).not.toHaveProperty('response_format');
    expect(nvidia).not.toHaveBeenCalled();
  });

  it('fails over to the secondary provider when the primary dies before any text', async () => {
    nvidia.mockImplementation(async () => new Response('down', { status: 503 }));

    const pending = collect(AIProviderAdapter.streamResponse(request));
    await vi.advanceTimersByTimeAsync(3000);
    const { deltas, done } = await pending;

    expect(nvidia).toHaveBeenCalledTimes(3);
    expect(deltas).toEqual(['Groq ', 'reply']);
    expect(done).toMatchObject({ provider: 'groq', model: 'qwen/qwen3.8-27b', fallbackTriggered: true });
  });

  it('retries the connection once more after a transient error and then streams normally', async () => {
    nvidia.mockResolvedValueOnce(new Response('busy', { status: 503 })).mockResolvedValueOnce(sseResponse([textDelta('ok')]));

    const pending = collect(AIProviderAdapter.streamResponse(request));
    await vi.advanceTimersByTimeAsync(1000);
    const { deltas, done } = await pending;

    expect(nvidia).toHaveBeenCalledTimes(2);
    expect(deltas).toEqual(['ok']);
    expect(done?.fallbackTriggered).toBe(false);
  });

  it('does not retry an unconfigured provider or a 4xx, it goes straight to the next provider', async () => {
    vi.stubEnv('NVIDIA_API_KEY', '');
    const unconfigured = await collect(AIProviderAdapter.streamResponse(request));
    expect(nvidia).not.toHaveBeenCalled();
    expect(unconfigured.done).toMatchObject({ provider: 'groq', fallbackTriggered: true });

    vi.stubEnv('NVIDIA_API_KEY', 'unit-test-key');
    nvidia.mockImplementation(async () => new Response('bad key', { status: 401 }));
    const rejected = await collect(AIProviderAdapter.streamResponse(request));
    expect(nvidia).toHaveBeenCalledTimes(1);
    expect(rejected.done).toMatchObject({ provider: 'groq', fallbackTriggered: true });
  });

  it('stops with AIStreamInterruptedError instead of failing over once text was delivered', async () => {
    nvidia.mockResolvedValue(sseResponse([textDelta('Partial '), textDelta('answer')], new Error('socket hang up')));
    const received: string[] = [];

    const failure = await (async () => {
      try {
        for await (const event of AIProviderAdapter.streamResponse(request)) {
          if (event.type === 'delta') received.push(event.delta);
        }
      } catch (error) {
        return error;
      }
    })();

    expect(received).toEqual(['Partial ', 'answer']);
    expect(failure).toBeInstanceOf(AIStreamInterruptedError);
    expect(failure).toMatchObject({ provider: 'nvidia', partialContent: 'Partial answer' });
    expect(groq).not.toHaveBeenCalled();
    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({ provider: 'nvidia', success: false }));
  });

  it('throws when every provider fails before producing text', async () => {
    nvidia.mockImplementation(async () => new Response('down', { status: 500 }));
    groq.mockRejectedValue(new Error('Groq unavailable'));

    const pending = collect(AIProviderAdapter.streamResponse(request)).catch(error => error as Error);
    await vi.advanceTimersByTimeAsync(10_000);

    expect(await pending).toMatchObject({ message: 'All AI providers failed. Last error: provider_error' });
    expect(mocks.audit).toHaveBeenLastCalledWith(expect.objectContaining({ success: false, provider: 'groq' }));
  });

  it('treats a stream that ends without any content as a failure of that provider', async () => {
    nvidia.mockResolvedValue(sseResponse(['data: [DONE]\n\n']));

    const pending = collect(AIProviderAdapter.streamResponse(request));
    await vi.advanceTimersByTimeAsync(3000);

    expect((await pending).done).toMatchObject({ provider: 'groq', fallbackTriggered: true });
  });

  it('honours an abort signal and does not fall back to another provider', async () => {
    const controller = new AbortController();
    controller.abort();
    nvidia.mockImplementation(async (_url, init) => {
      if (init?.signal?.aborted) throw new DOMException('Aborted', 'AbortError');
      return sseResponse([textDelta('never')]);
    });

    await expect(collect(AIProviderAdapter.streamResponse(request, { signal: controller.signal }))).rejects.toMatchObject({ name: 'AbortError' });
    expect(nvidia).toHaveBeenCalledTimes(1);
    expect(groq).not.toHaveBeenCalled();
  });

  it('records a provider-stream audit entry scoped to the tenant', async () => {
    nvidia.mockResolvedValue(sseResponse([textDelta('hi'), dataLine({ choices: [], usage: { total_tokens: 7 } })]));

    await collect(AIProviderAdapter.streamResponse(request));

    expect(mocks.audit).toHaveBeenCalledWith(expect.objectContaining({
      userId: 'tenant-one', requestType: 'provider-stream', provider: 'nvidia', tokensUsed: 7, success: true, cached: false,
    }));
  });

  it('opens the shared circuit breaker after repeated stream failures so later calls skip the provider', async () => {
    nvidia.mockImplementation(async () => new Response('down', { status: 500 }));
    for (let i = 0; i < 2; i++) {
      const pending = collect(AIProviderAdapter.streamResponse(request));
      await vi.advanceTimersByTimeAsync(3000);
      expect((await pending).done?.provider).toBe('groq');
    }
    expect(AIProviderAdapter.getProviderHealth('nvidia')).toMatchObject({ status: 'down' });

    const callsBefore = nvidia.mock.calls.length;
    const { done } = await collect(AIProviderAdapter.streamResponse(request));
    expect(nvidia.mock.calls.length).toBe(callsBefore);
    expect(done).toMatchObject({ provider: 'groq', fallbackTriggered: true });
  });
});

describe('AIProviderAdapter.generateResponse', () => {
  it('uses only loopback when local Ollama is selected', async () => {
    vi.stubEnv('OLLAMA_ENABLED', 'true');
    const localFetch = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json({ choices: [{ message: { content: 'Local tutor reply' } }] }),
    );
    vi.stubGlobal('fetch', localFetch);

    await expect(AIProviderAdapter.generateResponse({
      ...request, providerPreference: 'ollama', cache: false,
    })).resolves.toMatchObject({ provider: 'ollama', model: 'qwen3:8b' });
    expect(localFetch).toHaveBeenCalledExactlyOnceWith('http://127.0.0.1:11434/v1/chat/completions', expect.objectContaining({
      headers: { 'Content-Type': 'application/json' },
    }));
    expect(nvidia).not.toHaveBeenCalled();
    expect(groq).not.toHaveBeenCalled();
  });

  it('uses the configured NVIDIA model and returns plain text', async () => {
    vi.stubEnv('NVIDIA_CHAT_MODEL', 'meta/custom-test-model');
    nvidia.mockResolvedValueOnce(Response.json({
      choices: [{ message: { content: 'Practice graph traversal.' } }],
      usage: { total_tokens: 13 },
    }));

    await expect(AIProviderAdapter.generateResponse({ ...request, cache: false })).resolves.toMatchObject({
      content: 'Practice graph traversal.', provider: 'nvidia', model: 'meta/custom-test-model', tokensUsed: 13,
    });
    expect(JSON.parse(String(nvidia.mock.calls[0]?.[1]?.body))).toMatchObject({ model: 'meta/custom-test-model' });
    expect(groq).not.toHaveBeenCalled();
  });

  it('uses Groq immediately when NVIDIA rejects its key', async () => {
    nvidia.mockResolvedValueOnce(new Response('', { status: 401 }));
    groq.mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'Build a practice plan.' } }] }));

    await expect(AIProviderAdapter.generateResponse({ ...request, cache: false })).resolves.toMatchObject({
      provider: 'groq', model: 'qwen/qwen3.8-27b', fallbackTriggered: true,
    });
    expect(nvidia).toHaveBeenCalledOnce();
    expect(groq).toHaveBeenCalledOnce();
  });
});
