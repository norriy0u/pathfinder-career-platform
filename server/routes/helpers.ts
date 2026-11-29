import { getAIConfig } from '../config/ai.js';
import { getServerEnv, resolveActiveStorageMode } from '../config/env.js';
import { buildNormalizedCacheKey } from '../ai/cache.js';
import { callGroqStructured, type AICallMode } from '../ai/client.js';
import { checkAndReserveRateLimit } from '../ai/rateLimit.js';
import type { StorageRepository } from '../db/types.js';
import type { AIQuotaStatus } from '../../shared/types.js';
import { z } from 'zod';

export async function verifyTurnstileIfConfigured(token?: string): Promise<boolean> {
  const env = getServerEnv();
  if (!env.turnstileSecretKey) return true;
  if (!token) return false;
  try {
    const res = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: env.turnstileSecretKey,
        response: token,
      }),
    });
    const data = (await res.json()) as { success?: boolean };
    return Boolean(data.success);
  } catch {
    return false;
  }
}

export async function getQuotaStatus(repo: StorageRepository, userId: string): Promise<AIQuotaStatus> {
  const env = getServerEnv();
  const aiCfg = getAIConfig();
  const today = new Date().toISOString().slice(0, 10);
  const usage = await repo.getAIUsage(userId, today);
  return {
    aiEnabled: aiCfg.enabled,
    provider: aiCfg.provider,
    modelPrimary: aiCfg.modelPrimary,
    modelFast: aiCfg.modelFast,
    userRequestsUsedToday: usage.user.requestsToday,
    userRequestsDailyLimit: env.aiDailyUserLimit,
    userTokensUsedToday: usage.user.tokensToday,
    userTokensDailyLimit: env.aiDailyUserTokenLimit,
    remainingRequestsToday: Math.max(0, env.aiDailyUserLimit - usage.user.requestsToday),
    storageMode: resolveActiveStorageMode(env),
  };
}

export async function runCachedGuardedAI<T>(params: {
  repo: StorageRepository;
  userId: string;
  taskType: keyof ReturnType<typeof getAIConfig>['maxTokensByTask'];
  cacheNamespace: string;
  cacheKeyInput: unknown;
  useFastModel?: boolean;
  systemPrompt: string;
  userPrompt: string;
  schemaName: string;
  jsonSchema: Record<string, unknown>;
  zodSchema: z.ZodType<T>;
}): Promise<{ data?: T; meta: AICallMode }> {
  const cfg = getAIConfig();
  if (!cfg.enabled) {
    return {
      meta: {
        kind: 'fallback',
        reason:
          process.env.AI_ENABLED === 'false'
            ? 'AI disabled (AI_ENABLED=false); using deterministic rule-based mode.'
            : 'Groq API key not configured; using deterministic rule-based mode.',
      },
    };
  }

  const cacheKey = buildNormalizedCacheKey(params.cacheNamespace, params.cacheKeyInput);
  const cached = await params.repo.getAICache<T>(cacheKey);
  if (cached) {
    const validated = params.zodSchema.safeParse(cached);
    if (validated.success) {
      return {
        data: validated.data,
        meta: {
          kind: 'ai',
          model: params.useFastModel ? cfg.modelFast : cfg.modelPrimary,
          tokensUsed: 0,
          fromCache: true,
        },
      };
    }
  }

  const today = new Date().toISOString().slice(0, 10);
  const usage = await params.repo.getAIUsage(params.userId, today);
  const rpmCacheKey = `rl:rpm:${params.userId}`;
  const rpmState = await params.repo.getAICache<{ timestamps: number[] }>(rpmCacheKey);
  const gate = checkAndReserveRateLimit({
    userId: params.userId,
    userDailyUsage: usage.user,
    globalDailyRequests: usage.globalRequests,
    recentTimestampsMs: rpmState?.timestamps ?? null,
  });

  if (gate.allowed && gate.updatedTimestampsMs) {
    await params.repo.setAICache(rpmCacheKey, 'rate_limit_rpm', 'system', {
      timestamps: gate.updatedTimestampsMs,
    });
  }

  if (!gate.allowed) {
    return {
      meta: {
        kind: 'fallback',
        reason: gate.reason || 'Quota limit reached.',
        retryAfterSeconds: gate.retryAfterSeconds,
      },
    };
  }

  const result = await callGroqStructured({
    taskType: params.taskType,
    useFastModel: params.useFastModel,
    systemPrompt: params.systemPrompt,
    userPrompt: params.userPrompt,
    schemaName: params.schemaName,
    jsonSchema: params.jsonSchema,
    zodSchema: params.zodSchema,
  });

  if (result.data && result.meta.kind === 'ai') {
    await params.repo.incrementAIUsage(params.userId, today, result.meta.tokensUsed);
    await params.repo.setAICache(cacheKey, params.taskType, result.meta.model, result.data);
  }

  return result;
}
