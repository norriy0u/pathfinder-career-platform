export interface AIConfig {
  enabled: boolean;
  provider: string;
  apiKey: string;
  modelPrimary: string;
  modelFast: string;
  modelFallback: string;
  requestTimeoutMs: number;
  maxTokensByTask: {
    jdExtract: number;
    discover: number;
    roadmapEnrich: number;
    projectBrief: number;
    interviewFeedback: number;
    portfolioPolish: number;
    chat: number;
    chatSummary: number;
  };
}

/**
 * Single source of truth for AI provider & model configuration.
 * All model identifiers MUST originate from environment variables with safe defaults.
 */
export function getAIConfig(): AIConfig {
  const aiEnabledEnv = (process.env.AI_ENABLED ?? 'true').toLowerCase();
  const apiKey = (process.env.GROQ_API_KEY ?? '').trim();
  const hasRealKey = apiKey.length > 10 && !apiKey.includes('your_groq_api_key');

  return {
    enabled: aiEnabledEnv !== 'false' && hasRealKey,
    provider: process.env.AI_PROVIDER || 'groq',
    apiKey,
    modelPrimary: process.env.GROQ_MODEL || 'openai/gpt-oss-120b',
    modelFast: process.env.GROQ_MODEL_FAST || 'openai/gpt-oss-20b',
    modelFallback: process.env.GROQ_MODEL_FALLBACK || 'llama-3.3-70b-versatile',
    requestTimeoutMs: Number(process.env.AI_TIMEOUT_MS || 15000),
    maxTokensByTask: {
      jdExtract: 1400,
      discover: 1300,
      roadmapEnrich: 1200,
      projectBrief: 1100,
      interviewFeedback: 850,
      portfolioPolish: 650,
      chat: 750,
      chatSummary: 400,
    },
  };
}
