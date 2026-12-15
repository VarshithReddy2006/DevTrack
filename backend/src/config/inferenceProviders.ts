export const inferenceProviders = {
  nvidia: {
    endpoint: 'https://integrate.api.nvidia.com/v1/chat/completions',
    keyName: 'NVIDIA_API_KEY',
    modelName: 'NVIDIA_CHAT_MODEL',
    defaultModel: 'meta/llama-3.3-70b-instruct',
  },
  groq: {
    endpoint: 'https://api.groq.com/openai/v1/chat/completions',
    keyName: 'GROQ_API_KEY',
    modelName: 'GROQ_CHAT_MODEL',
    defaultModel: 'qwen/qwen3.8-27b',
  },
  ollama: {
    endpoint: 'http://127.0.0.1:11434/v1/chat/completions',
    keyName: '',
    modelName: 'OLLAMA_CHAT_MODEL',
    defaultModel: 'qwen3:8b',
  },
} as const;

export type AIProvider = keyof typeof inferenceProviders;

export function inferenceKey(provider: AIProvider): string | undefined {
  return provider === 'ollama' ? undefined : process.env[inferenceProviders[provider].keyName]?.trim() || undefined;
}

export function inferenceModel(provider: AIProvider): string {
  const settings = inferenceProviders[provider];
  return process.env[settings.modelName]?.trim() || settings.defaultModel;
}

export function isInferenceProviderConfigured(provider: AIProvider): boolean {
  return provider === 'ollama' ? process.env.OLLAMA_ENABLED === 'true' : Boolean(inferenceKey(provider));
}

export function defaultInferenceProvider(): AIProvider {
  return isInferenceProviderConfigured('ollama') ? 'ollama' : 'nvidia';
}

export function isInferenceConfigured(): boolean {
  return isInferenceProviderConfigured('ollama') || Boolean(inferenceKey('nvidia') || inferenceKey('groq'));
}

export function inferenceChain(primary: AIProvider): AIProvider[] {
  if (primary === 'ollama') return [primary];
  return [primary, primary === 'nvidia' ? 'groq' : 'nvidia'];
}
