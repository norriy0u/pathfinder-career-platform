import dns from 'node:dns/promises';
import net from 'node:net';
import * as cheerio from 'cheerio';

const MAX_RESPONSE_BYTES = 512 * 1024; // 512 KB cap
const FETCH_TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;

export interface SafeFetchResult {
  ok: boolean;
  finalUrl?: string;
  extractedText?: string;
  pageTitle?: string;
  errorReason?: string;
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to loopback, private, link-local,
 * carrier-grade NAT, multicast, or cloud metadata address spaces.
 */
export function isRestrictedIP(ipRaw: string): boolean {
  let ip = ipRaw.trim().toLowerCase();
  if (ip.startsWith('::ffff:')) {
    ip = ip.slice(7);
  }
  if (net.isIPv4(ip)) {
    const parts = ip.split('.').map(Number);
    if (parts.length !== 4 || parts.some((p) => Number.isNaN(p) || p < 0 || p > 255)) return true;
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & cloud metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // multicast / reserved
    return false;
  }

  if (net.isIPv6(ip)) {
    const normalized = ip.split('%')[0];
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fc') || normalized.startsWith('fd')) return true; // ULA fc00::/7
    if (normalized.startsWith('fe8') || normalized.startsWith('fe9') || normalized.startsWith('fea') || normalized.startsWith('feb')) {
      return true; // fe80::/10 link-local
    }
    if (normalized.startsWith('ff')) return true; // multicast
    return false;
  }

  return true;
}

export function validateUrlSyntax(rawUrl: string): { valid: true; url: URL } | { valid: false; reason: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed || trimmed.length > 2048) {
    return { valid: false, reason: 'URL is empty or exceeds 2048 characters.' };
  }
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { valid: false, reason: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    return { valid: false, reason: `Disallowed URL scheme "${parsed.protocol}". Only http/https are allowed.` };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, reason: 'URLs containing embedded credentials are not allowed.' };
  }

  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    return { valid: false, reason: `Non-standard port "${parsed.port}" is blocked.` };
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host.endsWith('.arpa')
  ) {
    return { valid: false, reason: 'Local or internal hostnames are blocked.' };
  }

  if (net.isIP(host) && isRestrictedIP(host)) {
    return { valid: false, reason: 'Private, loopback, or metadata IP addresses are blocked.' };
  }

  return { valid: true, url: parsed };
}

export async function resolveAndVerifyPublicHost(hostname: string): Promise<{ ok: true } | { ok: false; reason: string }> {
  if (net.isIP(hostname)) {
    return isRestrictedIP(hostname)
      ? { ok: false, reason: 'Target IP address is in a restricted/private range.' }
      : { ok: true };
  }
  try {
    const records = await dns.lookup(hostname, { all: true });
    if (!records || records.length === 0) {
      return { ok: false, reason: 'Hostname could not be resolved.' };
    }
    for (const rec of records) {
      if (isRestrictedIP(rec.address)) {
        return { ok: false, reason: 'Hostname resolves to a private or restricted IP address.' };
      }
    }
    return { ok: true };
  } catch {
    return { ok: false, reason: 'DNS resolution failed for the supplied URL.' };
  }
}

export function extractReadableTextFromHtml(html: string): { title: string; text: string } {
  const $ = cheerio.load(html);
  const title = $('title').first().text().trim() || $('h1').first().text().trim() || 'Job Posting';
  $('script, style, noscript, svg, nav, footer, iframe').remove();
  const raw = ($('main').text() || $('article').text() || $('body').text() || '').replace(/\s+/g, ' ').trim();
  return {
    title: title.slice(0, 180),
    text: raw.slice(0, 14000),
  };
}

export async function safeFetchJobUrl(
  rawUrl: string,
  options?: {
    fetchImpl?: typeof fetch;
    dnsCheck?: (hostname: string) => Promise<{ ok: true } | { ok: false; reason: string }>;
  },
): Promise<SafeFetchResult> {
  const fetchFn = options?.fetchImpl || fetch;
  const dnsVerify = options?.dnsCheck || resolveAndVerifyPublicHost;

  let currentUrl = rawUrl;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const syntax = validateUrlSyntax(currentUrl);
    if (!syntax.valid) {
      return { ok: false, errorReason: syntax.reason };
    }

    const dnsRes = await dnsVerify(syntax.url.hostname);
    if (!dnsRes.ok) {
      return { ok: false, errorReason: dnsRes.reason };
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);

    try {
      const res = await fetchFn(syntax.url.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'PATHFINDER-CareerBot/1.0 (+educational-career-analysis)',
          Accept: 'text/html, text/plain;q=0.9',
        },
      });
      clearTimeout(timer);

      if (res.status >= 300 && res.status < 400) {
        const location = res.headers.get('location');
        if (!location) {
          return { ok: false, errorReason: 'Redirect response lacked a Location header.' };
        }
        currentUrl = new URL(location, syntax.url).toString();
        continue;
      }

      if (!res.ok) {
        return {
          ok: false,
          errorReason: `Site returned HTTP ${res.status}. Many job boards block automated fetches — please paste the job description text directly.`,
        };
      }

      const contentType = (res.headers.get('content-type') || '').toLowerCase();
      if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
        return {
          ok: false,
          errorReason: 'URL did not return readable HTML or plain text. Please paste the job description directly.',
        };
      }

      const contentLength = Number(res.headers.get('content-length') || 0);
      if (contentLength > MAX_RESPONSE_BYTES) {
        return { ok: false, errorReason: 'Page exceeded the 512 KB fetch cap. Please paste the job description text.' };
      }

      const reader = res.body?.getReader();
      if (!reader) {
        const text = (await res.text()).slice(0, MAX_RESPONSE_BYTES);
        const parsed = contentType.includes('html') ? extractReadableTextFromHtml(text) : { title: 'Job Posting', text };
        if (parsed.text.length < 120) {
          return {
            ok: false,
            errorReason: 'The fetched page contained very little readable text (likely JS-rendered or login-walled). Please paste the JD text directly.',
          };
        }
        return { ok: true, finalUrl: syntax.url.toString(), pageTitle: parsed.title, extractedText: parsed.text };
      }

      const chunks: Uint8Array[] = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
          total += value.byteLength;
          if (total > MAX_RESPONSE_BYTES) {
            await reader.cancel();
            return { ok: false, errorReason: 'Response exceeded 512 KB size limit. Please paste the JD text directly.' };
          }
          chunks.push(value);
        }
      }

      const buffer = Buffer.concat(chunks);
      const decoded = buffer.toString('utf8');
      const parsed = contentType.includes('html')
        ? extractReadableTextFromHtml(decoded)
        : { title: 'Job Posting', text: decoded.slice(0, 14000) };

      if (parsed.text.length < 120) {
        return {
          ok: false,
          errorReason: 'Page yielded insufficient readable text (likely a dynamic SPA or gated board). Please paste the job description text directly.',
        };
      }

      return {
        ok: true,
        finalUrl: syntax.url.toString(),
        pageTitle: parsed.title,
        extractedText: parsed.text,
      };
    } catch (err) {
      clearTimeout(timer);
      const isTimeout = err instanceof Error && err.name === 'AbortError';
      return {
        ok: false,
        errorReason: isTimeout
          ? 'Fetching the job posting timed out after 5s. Please paste the job description text directly.'
          : 'Could not reach the job posting URL. Please paste the job description text directly.',
      };
    }
  }

  return { ok: false, errorReason: 'Too many redirects while fetching URL. Please paste the JD text directly.' };
}
