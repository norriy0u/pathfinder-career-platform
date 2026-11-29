export interface ServerEnv {
  nodeEnv: string;
  port: number;
  appOrigin: string;
  storageMode: 'auto' | 'supabase' | 'local';
  supabaseUrl: string;
  supabaseAnonKey: string;
  supabaseServiceRoleKey: string;
  sessionSecret: string;
  turnstileSecretKey: string;
  enableLiveOpportunities: boolean;
  aiDailyUserLimit: number;
  aiDailyGlobalLimit: number;
  aiRpmUserLimit: number;
  aiDailyUserTokenLimit: number;
}

export function normalizeSupabaseUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const parsed = new URL(trimmed);
    return parsed.origin;
  } catch {
    return trimmed.replace(/\/+$/, '');
  }
}

export function getServerEnv(): ServerEnv {
  const storageRaw = (process.env.STORAGE_MODE || 'auto').toLowerCase();
  const storageMode =
    storageRaw === 'supabase' || storageRaw === 'local' ? storageRaw : 'auto';

  return {
    nodeEnv: process.env.NODE_ENV || 'development',
    port: Number(process.env.PORT || 3001),
    appOrigin: process.env.APP_ORIGIN || 'http://localhost:5173',
    storageMode,
    supabaseUrl: normalizeSupabaseUrl(process.env.SUPABASE_URL || ''),
    supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
    supabaseServiceRoleKey: (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim(),
    sessionSecret:
      process.env.SESSION_SECRET || 'pathfinder-local-dev-session-secret-change-in-prod',
    turnstileSecretKey: (process.env.TURNSTILE_SECRET_KEY || '').trim(),
    enableLiveOpportunities: (process.env.ENABLE_LIVE_OPPORTUNITIES || 'true').toLowerCase() !== 'false',
    aiDailyUserLimit: Number(process.env.AI_DAILY_USER_LIMIT || 30),
    aiDailyGlobalLimit: Number(process.env.AI_DAILY_GLOBAL_LIMIT || 700),
    aiRpmUserLimit: Number(process.env.AI_RPM_USER_LIMIT || 6),
    aiDailyUserTokenLimit: Number(process.env.AI_DAILY_USER_TOKEN_LIMIT || 45000),
  };
}

export function resolveActiveStorageMode(env = getServerEnv()): 'supabase' | 'local_sqlite' {
  if (env.storageMode === 'local') return 'local_sqlite';
  if (env.storageMode === 'supabase') {
    if (!env.supabaseUrl || !env.supabaseAnonKey) {
      throw new Error('STORAGE_MODE=supabase requires SUPABASE_URL and SUPABASE_ANON_KEY to be set.');
    }
    return 'supabase';
  }
  if (env.supabaseUrl && env.supabaseAnonKey) return 'supabase';
  return 'local_sqlite';
}
