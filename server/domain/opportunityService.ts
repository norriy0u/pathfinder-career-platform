import type { OpportunityItem, UserSkill } from '../../shared/types.js';
import { normalizeSkillName } from './gapEngine.js';

export interface CuratedPortalSeed {
  id: string;
  title: string;
  company: string;
  location: string;
  domain: string;
  eligibility: string;
  skills: string[];
  officialUrl: string;
  sourceName: string;
  searchQuerySuggestion: string;
  strategyNote: string;
}

interface RemotiveJob {
  id: number;
  url: string;
  title: string;
  company_name: string;
  category: string;
  tags?: string[];
  job_type?: string;
  publication_date: string;
  candidate_required_location?: string;
  salary?: string;
}

interface ArbeitnowJob {
  slug: string;
  company_name: string;
  title: string;
  tags?: string[];
  location: string;
  remote: boolean;
  url: string;
  created_at: number;
}

const SIX_HOURS_MS = 6 * 60 * 60 * 1000;

export function annotateOpportunityMatch(
  item: OpportunityItem,
  userSkills: UserSkill[],
  targetRoleTitle?: string,
): OpportunityItem {
  const userNorms = new Set(userSkills.map((s) => normalizeSkillName(s.name)));
  const matched: string[] = [];
  const gaps: string[] = [];

  for (const sk of item.skills) {
    if (userNorms.has(normalizeSkillName(sk))) {
      matched.push(sk);
    } else {
      gaps.push(sk);
    }
  }

  const roleHint = targetRoleTitle ? ` Relative to "${targetRoleTitle}", verify JD details in Target Lab.` : '';
  const matchSummary =
    item.skills.length > 0
      ? `Profile matches ${matched.length}/${item.skills.length} listed skills (${matched.join(', ') || 'none yet'}).${roleHint}`
      : `Review full eligibility at source link.${roleHint}`;

  return {
    ...item,
    matchSummary,
    gapsToClose: gaps.slice(0, 5),
  };
}

export async function fetchCachedOrLiveOpportunities(params: {
  enableLive: boolean;
  cachedRows: OpportunityItem[];
  saveOpportunities: (items: OpportunityItem[]) => void;
  curatedPortals: CuratedPortalSeed[];
  fetchImpl?: typeof fetch;
}): Promise<{ items: OpportunityItem[]; liveStatusNote: string }> {
  const now = Date.now();
  const nowIso = new Date(now).toISOString();

  const fallbackItems: OpportunityItem[] = params.curatedPortals.map((p) => ({
    id: p.id,
    title: p.title,
    company: p.company,
    location: p.location,
    domain: p.domain,
    eligibility: p.eligibility,
    skills: p.skills,
    officialUrl: p.officialUrl,
    sourceName: p.sourceName,
    sourceUrl: p.officialUrl,
    lastCheckedAt: '2026-11-29',
    isFallbackSearchStrategy: true,
    searchQuerySuggestion: p.searchQuerySuggestion,
    matchSummary: p.strategyNote,
    provenance: {
      label: 'Curated PATHFINDER data',
      source: `${p.sourceName} (search strategy & official portal)`,
      retrievedAt: '2026-11-29',
    },
  }));

  const liveCached = params.cachedRows.filter((r) => !r.isFallbackSearchStrategy);
  const newestCheck = liveCached.reduce((max, r) => {
    const t = Date.parse(r.lastCheckedAt || '0');
    return Number.isNaN(t) ? max : Math.max(max, t);
  }, 0);

  if (liveCached.length > 0 && now - newestCheck < SIX_HOURS_MS) {
    return {
      items: [...liveCached.slice(0, 10), ...fallbackItems],
      liveStatusNote: `Showing cached public listings (Remotive/Arbeitnow, refreshed within 6h to respect API rate limits) + curated official portals.`,
    };
  }

  if (!params.enableLive) {
    return {
      items: fallbackItems,
      liveStatusNote:
        'Live external opportunity feeds disabled; showing verified official career portals and targeted search strategies.',
    };
  }

  const fetchFn = params.fetchImpl || fetch;
  const freshLive: OpportunityItem[] = [];

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const remRes = await fetchFn('https://remotive.com/api/remote-jobs?limit=8', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    }).catch(() => null);
    clearTimeout(timer);

    if (remRes && remRes.ok) {
      const data = (await remRes.json()) as { jobs?: RemotiveJob[] };
      for (const job of (data.jobs || []).slice(0, 6)) {
        freshLive.push({
          id: `remotive-${job.id}`,
          title: job.title,
          company: job.company_name,
          location: job.candidate_required_location || 'Remote',
          domain: job.category || 'Technology',
          eligibility: job.job_type ? `${job.job_type} · Check source listing for eligibility` : 'Check source listing',
          skills: (job.tags || []).slice(0, 5),
          stipendOrSalary: job.salary || undefined,
          officialUrl: job.url,
          sourceName: 'Remotive Public API (24h delayed feed)',
          sourceUrl: job.url,
          lastCheckedAt: nowIso,
          isFallbackSearchStrategy: false,
          provenance: {
            label: 'Verified source',
            source: 'Remotive.com Public API',
            retrievedAt: nowIso,
            note: 'Mandatory Remotive attribution; verify live status on Remotive before applying.',
          },
        });
      }
    }
  } catch {
    // Fall through cleanly
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    const arbRes = await fetchFn('https://www.arbeitnow.com/api/job-board-api', {
      signal: controller.signal,
      headers: { Accept: 'application/json' },
    }).catch(() => null);
    clearTimeout(timer);

    if (arbRes && arbRes.ok) {
      const data = (await arbRes.json()) as { data?: ArbeitnowJob[] };
      for (const job of (data.data || []).slice(0, 6)) {
        freshLive.push({
          id: `arbeitnow-${job.slug.slice(0, 40)}`,
          title: job.title,
          company: job.company_name,
          location: job.remote ? `Remote / ${job.location}` : job.location,
          domain: 'Technology & European ATS',
          eligibility: 'Check company ATS listing for visa/experience eligibility',
          skills: (job.tags || []).slice(0, 5),
          officialUrl: job.url,
          sourceName: 'Arbeitnow Public API',
          sourceUrl: job.url,
          lastCheckedAt: nowIso,
          isFallbackSearchStrategy: false,
          provenance: {
            label: 'Verified source',
            source: 'Arbeitnow.com Public API',
            retrievedAt: nowIso,
            note: 'Linked directly to Arbeitnow ATS source.',
          },
        });
      }
    }
  } catch {
    // Fall through cleanly
  }

  if (freshLive.length > 0) {
    params.saveOpportunities(freshLive);
    return {
      items: [...freshLive, ...fallbackItems],
      liveStatusNote:
        'Fetched live listings from Remotive & Arbeitnow public APIs (cached for 6h) alongside verified regional/internship career portals.',
    };
  }

  return {
    items: fallbackItems,
    liveStatusNote:
      'Live public feeds unreachable (offline or rate-limited); showing verified official career portals, ready-made ATS search queries, and strategy guidance.',
  };
}
