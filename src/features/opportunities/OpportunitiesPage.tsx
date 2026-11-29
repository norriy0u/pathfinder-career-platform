import { useEffect, useState } from 'react';
import { Briefcase, ExternalLink, RefreshCw, Search } from 'lucide-react';
import { Card, PillButton, SectionHeader, SkeletonCard } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import type { OpportunityItem } from '@shared/types';

export function OpportunitiesPage() {
  const [loading, setLoading] = useState(true);
  const [note, setNote] = useState('');
  const [items, setItems] = useState<OpportunityItem[]>([]);
  const [filterText, setFilterText] = useState('');

  async function load() {
    setLoading(true);
    try {
      const res = await api.opportunities();
      setNote(res.liveStatusNote);
      setItems(res.items);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const filtered = items.filter((it) => {
    if (!filterText.trim()) return true;
    const q = filterText.toLowerCase();
    return (
      it.title.toLowerCase().includes(q) ||
      it.company.toLowerCase().includes(q) ||
      it.domain.toLowerCase().includes(q) ||
      it.skills.some((s) => s.toLowerCase().includes(q))
    );
  });

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="ToS-Compliant Discovery"
        title="Opportunity Intelligence"
        accentWord="Opportunity"
        subtitle="Verified official portals, ATS boolean search strategies, and rate-limit-friendly Remotive/Arbeitnow public feeds with real profile matching."
        rightSlot={
          <PillButton type="button" variant="secondary" size="sm" onClick={load} loading={loading}>
            <RefreshCw className="h-3.5 w-3.5" /> Refresh
          </PillButton>
        }
      />

      {note && (
        <div className="rounded-2xl bg-[#EBF2FE] border border-[#BDD4FC] px-4 py-3 text-xs text-[#1E3A8A]">
          {note}
        </div>
      )}

      <div className="relative max-w-md">
        <Search className="h-4 w-4 text-[#666D86] absolute left-3.5 top-3" aria-hidden="true" />
        <input
          value={filterText}
          onChange={(e) => setFilterText(e.target.value)}
          placeholder="Filter by role, domain, company, or skill..."
          aria-label="Filter opportunities"
          className="w-full rounded-full border border-[#DDD3C3] bg-white pl-10 pr-4 py-2 text-sm"
        />
      </div>

      {loading ? (
        <div className="grid md:grid-cols-2 gap-4">
          <SkeletonCard />
          <SkeletonCard />
        </div>
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((item) => (
            <Card key={item.id} className="flex flex-col justify-between space-y-3">
              <div className="space-y-2">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-[#1D4E68]">
                      {item.isFallbackSearchStrategy ? 'Official Portal / Search Strategy' : 'Public Feed Listing'}
                    </span>
                    <h2 className="font-display text-lg font-bold leading-snug">{item.title}</h2>
                    <p className="text-xs text-[#4E546C]">
                      {item.company} · {item.location}
                    </p>
                  </div>
                  <Briefcase className="h-4 w-4 text-[#0F766E] shrink-0" aria-hidden="true" />
                </div>

                <ProvenanceBadge provenance={item.provenance} compact />

                <div className="text-xs space-y-1 text-[#4E546C]">
                  <p>
                    <strong>Eligibility:</strong> {item.eligibility}
                  </p>
                  {item.stipendOrSalary && (
                    <p>
                      <strong>Reported Compensation:</strong> {item.stipendOrSalary}
                    </p>
                  )}
                  <p>
                    <strong>Source:</strong> {item.sourceName} · Checked {item.lastCheckedAt.slice(0, 10)}
                  </p>
                </div>

                {item.skills.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {item.skills.map((s) => (
                      <span key={s} className="rounded-full bg-[#F2ECE2] px-2.5 py-0.5 text-[11px] font-medium">
                        {s}
                      </span>
                    ))}
                  </div>
                )}

                {item.matchSummary && (
                  <p className="text-xs rounded-xl bg-[#FAF7F2] border border-[#E5DCCD] p-2.5 text-[#1A1D2E]">
                    {item.matchSummary}
                  </p>
                )}

                {item.searchQuerySuggestion && (
                  <div className="text-[11px] font-mono-code bg-[#F1F5F9] rounded-xl p-2.5 text-[#334155] break-all">
                    Query: {item.searchQuerySuggestion}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#E5DCCD] flex justify-between items-center">
                <span className="text-[11px] text-[#666D86]">Verify status directly on official link</span>
                <a
                  href={item.officialUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-[#1D4E68] text-white px-3.5 py-1.5 text-xs font-semibold hover:bg-[#153C50]"
                >
                  Open Source <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
