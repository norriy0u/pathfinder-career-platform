import dns from 'node:dns';
import { z } from 'zod';
import { getAIConfig } from '../config/ai.js';
import { containsProhibitedClaim, PROMPT_INJECTION_SYSTEM_GUARD } from './sanitize.js';

try {
  dns.setDefaultResultOrder('ipv4first');
} catch {
  // Ignore on runtimes without dns ordering support
}

export type AICallMode =
  | { kind: 'ai'; model: string; tokensUsed: number; fromCache?: boolean }
  | { kind: 'fallback'; reason: string; retryAfterSeconds?: number };

export interface StructuredAIResult<T> {
  data?: T;
  meta: AICallMode;
}

export interface TextAIResult {
  text?: string;
  meta: AICallMode;
}

interface GroqChatChoice {
  message?: { content?: string | null };
}

interface GroqChatResponse {
  choices?: GroqChatChoice[];
  usage?: { total_tokens?: number };
}

function parseRetryAfterSeconds(headers: Headers, bodyText: string): number {
  const hdr = headers.get('retry-after');
  if (hdr) {
    const parsed = Number(hdr);
    if (!Number.isNaN(parsed) && parsed > 0) return Math.ceil(parsed);
  }
  const match = bodyText.match(/try again in (\d+(?:\.\d+)?)s/i);
  if (match) return Math.ceil(Number(match[1]));
  return 15;
}

function extractJsonString(raw: string): string {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = trimmed.indexOf('{');
  const lastBrace = trimmed.lastIndexOf('}');
  if (firstBrace >= 0 && lastBrace > firstBrace) {
    return trimmed.slice(firstBrace, lastBrace + 1);
  }
  return trimmed;
}

export async function callGroqStructured<T>(params: {
  taskType: keyof ReturnType<typeof getAIConfig>['maxTokensByTask'];
  useFastModel?: boolean;
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
  fetchImpl?: typeof fetch;
}): Promise<StructuredAIResult<T>> {
  const cfg = getAIConfig();
  if (!cfg.enabled) {
    return {
      meta: {
        kind: 'fallback',
        reason:
          process.env.AI_ENABLED === 'false'
            ? 'AI disabled by AI_ENABLED=false kill-switch'
            : 'GROQ_API_KEY not configured; using rule-based engine',
      },
    };
  }

  const fetchFn = params.fetchImpl || fetch;
  const primaryModel = params.useFastModel ? cfg.modelFast : cfg.modelPrimary;
  const modelsToTry = [primaryModel, cfg.modelFallback].filter(
    (m, i, arr) => Boolean(m) && arr.indexOf(m) === i,
  );
  const maxTokens = cfg.maxTokensByTask[params.taskType];

  let lastReason = 'AI service unavailable';
  let lastRetryAfter: number | undefined;

  for (const model of modelsToTry) {
    for (let attempt = 0; attempt < 2; attempt++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), cfg.requestTimeoutMs);

      const messages = [
        {
          role: 'system',
          content: `${PROMPT_INJECTION_SYSTEM_GUARD}\n\n${params.systemPrompt}\nRespond ONLY with valid JSON matching schema "${params.schemaName}".`,
        },
        {
          role: 'user',
          content:
            attempt === 0
              ? params.userPrompt
              : `${params.userPrompt}\n\nIMPORTANT: Your previous output failed schema validation. Return ONLY strict valid JSON satisfying all required fields and types.`,
        },
      ];

      const isReasoningOss = model.includes('gpt-oss');
      const requestBody: Record<string, unknown> = {
        model,
        temperature: 0.2,
        messages,
        response_format: {
          type: 'json_schema',
          json_schema: {
            name: params.schemaName,
            strict: false,
            schema: params.jsonSchema,
          },
        },
      };
      if (isReasoningOss) {
        requestBody.max_completion_tokens = maxTokens + 600;
        requestBody.reasoning_effort = 'low';
      } else {
        requestBody.max_tokens = maxTokens;
      }

      try {
        const res = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${cfg.apiKey}`,
          },
          body: JSON.stringify(requestBody),
        });
        clearTimeout(timer);

        if (res.status === 429) {
          const text = await res.text().catch(() => '');
          const retry = parseRetryAfterSeconds(res.headers, text);
          lastReason = `AI is busy (rate limit reached). Try again in ~${retry}s; your data is safe.`;
          lastRetryAfter = retry;
          break; // try fallback model or exit cleanly
        }

        if (!res.ok) {
          const errStatus = res.status;
          // Some models reject json_schema strict/parameter; retry once with json_object if 400
          if (errStatus === 400 && attempt === 0) {
            const fallbackBody: Record<string, unknown> = {
              model,
              temperature: 0.2,
              messages,
              response_format: { type: 'json_object' },
            };
            if (isReasoningOss) {
              fallbackBody.max_completion_tokens = maxTokens + 600;
              fallbackBody.reasoning_effort = 'low';
            } else {
              fallbackBody.max_tokens = maxTokens;
            }
            const fallbackRes = await fetchFn('https://api.groq.com/openai/v1/chat/completions', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${cfg.apiKey}`,
              },
              body: JSON.stringify(fallbackBody),
            }).catch(() => null);

            if (fallbackRes && fallbackRes.ok) {
              const jsonPayload = (await fallbackRes.json()) as GroqChatResponse;
              const content = jsonPayload.choices?.[0]?.message?.content || '';
              const parsed = validateParsedPayload(content, params.zodSchema);
              if (parsed.ok) {
                return {
                  data: parsed.value,
                  meta: {
                    kind: 'ai',
                    model,
                    tokensUsed: jsonPayload.usage?.total_tokens || 600,
                  },
                };
              }
            }
          }

          lastReason = `AI provider returned HTTP ${errStatus}; switched to rule-based fallback.`;
          continue;
        }

        const payload = (await res.json()) as GroqChatResponse;
        const content = payload.choices?.[0]?.message?.content || '';
        const parsed = validateParsedPayload(content, params.zodSchema);
        if (parsed.ok) {
          return {
            data: parsed.value,
            meta: {
              kind: 'ai',
              model,
              tokensUsed: payload.usage?.total_tokens || 600,
            },
          };
        }
        lastReason = parsed.reason;
      } catch (err) {
        clearTimeout(timer);
        const timedOut = err instanceof Error && err.name === 'AbortError';
        lastReason = timedOut
          ? 'AI request timed out; using deterministic rule-based output.'
          : 'AI network error; using deterministic rule-based output.';
        if (timedOut) break;
      }
    }
  }

  return {
    meta: {
      kind: 'fallback',
      reason: lastReason,
      retryAfterSeconds: lastRetryAfter,
    },
  };
}

function validateParsedPayload<T>(
  rawContent: string,
  schema: z.ZodType<T>,
): { ok: true; value: T } | { ok: false; reason: string } {
  if (!rawContent || containsProhibitedClaim(rawContent)) {
    return { ok: false, reason: 'AI output empty or violated anti-fabrication guardrails.' };
  }
  try {
    const jsonStr = extractJsonString(rawContent);
    const parsedJson = JSON.parse(jsonStr);
    const checked = schema.safeParse(parsedJson);
    if (!checked.success) {
      return { ok: false, reason: 'AI output failed strict Zod schema validation.' };
    }
    return { ok: true, value: checked.data };
  } catch {
    return { ok: false, reason: 'AI returned malformed JSON.' };
  }
}
