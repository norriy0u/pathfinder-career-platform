import { getServerEnv } from '../config/env.js';

export function buildSecurityHeaders(requestOrigin?: string): Record<string, string> {
  const env = getServerEnv();
  const isProd = env.nodeEnv === 'production' && !env.appOrigin.includes('localhost') && !env.appOrigin.includes('127.0.0.1');
  const allowedOrigins = new Set<string>([env.appOrigin]);
  if (!isProd) {
    allowedOrigins.add('http://localhost:5173');
    allowedOrigins.add('http://127.0.0.1:4173');
    allowedOrigins.add('http://localhost:4173');
    allowedOrigins.add('http://127.0.0.1:5173');
  }

  const corsOrigin =
    requestOrigin && allowedOrigins.has(requestOrigin) ? requestOrigin : env.appOrigin;

  return {
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'strict-origin-when-cross-origin',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': 'no-store',
    'Access-Control-Allow-Origin': corsOrigin,
    'Access-Control-Allow-Methods': 'GET, POST, PUT, PATCH, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type, Authorization, X-Demo-Token',
    'Access-Control-Allow-Credentials': 'true',
    Vary: 'Origin',
  };
}
