import crypto from 'node:crypto';

export function buildNormalizedCacheKey(namespace: string, input: unknown): string {
  const normalized = normalizeForHash(input);
  const digest = crypto.createHash('sha256').update(`${namespace}:${normalized}`).digest('hex');
  return `${namespace}:${digest}`;
}

function normalizeForHash(value: unknown): string {
  if (typeof value === 'string') {
    return value.trim().replace(/\s+/g, ' ').toLowerCase();
  }
  if (Array.isArray(value)) {
    return `[${value.map(normalizeForHash).join(',')}]`;
  }
  if (value && typeof value === 'object') {
    const entries = Object.entries(value as Record<string, unknown>)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([k, v]) => `${JSON.stringify(k)}:${normalizeForHash(v)}`);
    return `{${entries.join(',')}}`;
  }
  return JSON.stringify(value);
}
