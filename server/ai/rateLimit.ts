import { getServerEnv } from '../config/env.js';

export interface UsageSnapshot {
  requestsToday: number;
  tokensToday: number;
  lastRequestAtMs: number;
}

export interface RateLimitCheckResult {
  allowed: boolean;
  reason?: string;
  retryAfterSeconds?: number;
  remainingDailyRequests: number;
  dailyLimit: number;
  updatedTimestampsMs?: number[];
}

/**
 * Sliding window RPM check supporting DB-persisted timestamp arrays (preferred for
 * serverless persistence across instances), with in-memory fallback when no
 * external timestamp list is provided.
 */
const minuteBuckets = new Map<string, number[]>();

export function clearRateLimitBucketsForTests(): void {
  minuteBuckets.clear();
}

export function checkAndReserveRateLimit(params: {
  userId: string;
  userDailyUsage: UsageSnapshot;
  globalDailyRequests: number;
  recentTimestampsMs?: number[] | null;
  nowMs?: number;
}): RateLimitCheckResult {
  const env = getServerEnv();
  const now = params.nowMs ?? Date.now();

  if (params.globalDailyRequests >= env.aiDailyGlobalLimit) {
    return {
      allowed: false,
      reason: 'Platform daily AI quota reached; switching to rule-based guidance so your data stays safe.',
      retryAfterSeconds: 3600,
      remainingDailyRequests: 0,
      dailyLimit: env.aiDailyUserLimit,
    };
  }

  if (params.userDailyUsage.requestsToday >= env.aiDailyUserLimit) {
    return {
      allowed: false,
      reason: `Daily per-user AI limit (${env.aiDailyUserLimit} requests) reached. Using rule-based fallback until tomorrow.`,
      retryAfterSeconds: 3600,
      remainingDailyRequests: 0,
      dailyLimit: env.aiDailyUserLimit,
    };
  }

  if (params.userDailyUsage.tokensToday >= env.aiDailyUserTokenLimit) {
    return {
      allowed: false,
      reason: 'Daily per-user AI token budget reached. Using rule-based fallback.',
      retryAfterSeconds: 3600,
      remainingDailyRequests: 0,
      dailyLimit: env.aiDailyUserLimit,
    };
  }

  const windowStart = now - 60_000;
  const sourceList = params.recentTimestampsMs ?? minuteBuckets.get(params.userId) ?? [];
  const recent = sourceList.filter((ts) => ts > windowStart);
  if (recent.length >= env.aiRpmUserLimit) {
    const oldest = recent[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000));
    if (!params.recentTimestampsMs) minuteBuckets.set(params.userId, recent);
    return {
      allowed: false,
      reason: `Too many AI requests in one minute. Try again in ~${retryAfter}s; your data is safe.`,
      retryAfterSeconds: retryAfter,
      remainingDailyRequests: Math.max(0, env.aiDailyUserLimit - params.userDailyUsage.requestsToday),
      dailyLimit: env.aiDailyUserLimit,
      updatedTimestampsMs: recent,
    };
  }

  recent.push(now);
  if (!params.recentTimestampsMs) minuteBuckets.set(params.userId, recent);

  return {
    allowed: true,
    remainingDailyRequests: Math.max(0, env.aiDailyUserLimit - params.userDailyUsage.requestsToday - 1),
    dailyLimit: env.aiDailyUserLimit,
    updatedTimestampsMs: recent,
  };
}
