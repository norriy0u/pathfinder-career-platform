import { getServerEnv } from '../config/env.js';

export function buildSecurityHeaders(requestOrigin?: string): Record<string, string> {
  const env = getServerEnv();
  const allowedOrigins = new Set([
    env.appOrigin,
    'http://localhost:5173',
    'http://127.0.0.1:4173',
    'http://localhost:4173',
    'http://127.0.0.1:5173',
  ]);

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
