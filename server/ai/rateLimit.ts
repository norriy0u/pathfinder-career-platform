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
}

/**
 * In-memory sliding window for per-minute RPM bursts, combined with persistent
 * daily request/token counters from the database repository.
 */
const minuteBuckets = new Map<string, number[]>();

export function clearRateLimitBucketsForTests(): void {
  minuteBuckets.clear();
}

export function checkAndReserveRateLimit(params: {
  userId: string;
  userDailyUsage: UsageSnapshot;
  globalDailyRequests: number;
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
  const recent = (minuteBuckets.get(params.userId) || []).filter((ts) => ts > windowStart);
  if (recent.length >= env.aiRpmUserLimit) {
    const oldest = recent[0];
    const retryAfter = Math.max(1, Math.ceil((oldest + 60_000 - now) / 1000));
    minuteBuckets.set(params.userId, recent);
    return {
      allowed: false,
      reason: `Too many AI requests in one minute. Try again in ~${retryAfter}s; your data is safe.`,
      retryAfterSeconds: retryAfter,
      remainingDailyRequests: Math.max(0, env.aiDailyUserLimit - params.userDailyUsage.requestsToday),
      dailyLimit: env.aiDailyUserLimit,
    };
  }

  recent.push(now);
  minuteBuckets.set(params.userId, recent);

  return {
    allowed: true,
    remainingDailyRequests: Math.max(0, env.aiDailyUserLimit - params.userDailyUsage.requestsToday - 1),
    dailyLimit: env.aiDailyUserLimit,
  };
}
