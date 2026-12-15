/** Test suites must use fixtures for AI, even when a developer has a local .env file. */
export function disableLiveAiForTests(): void {
  process.env.OPENAI_API_KEY = '';
  process.env.GEMINI_API_KEY = '';
  const fetchFixture = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const { hostname } = new URL(input instanceof Request ? input.url : input);
    if (hostname === 'generativelanguage.googleapis.com' || hostname === 'api.openai.com') {
      throw new Error('Live AI requests are disabled in tests. Inject a provider fixture.');
    }
    return fetchFixture(input, init);
  };
}
