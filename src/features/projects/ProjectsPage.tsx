import { BookOpen, ExternalLink, FolderGit2, ShieldCheck } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { Card, EmptyState, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { useApp } from '../../lib/authContext';

export function ProjectsPage() {
  const { workspace, catalog } = useApp();
  const navigate = useNavigate();

  const recommendations = workspace?.projectRecommendations || [];
  const sources = catalog?.researchSources || [];

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Research-to-Project Intelligence"
        title="Projects & Verified Briefs"
        accentWord="Verified"
        subtitle="Role-targeted project blueprints separating curated official standards/datasets from project adaptations. Never fabricated citations."
      />

      {recommendations.length === 0 ? (
        <EmptyState
          icon={<FolderGit2 className="h-6 w-6" />}
          title="No target-matched projects yet"
          description="Analyze a role or job description in Target Lab to generate tailored project recommendations and research briefs."
          action={<PillButton onClick={() => navigate('/target-lab')}>Go to Target Lab</PillButton>}
        />
      ) : (
        <div className="space-y-5">
          {recommendations.map((proj) => (
            <Card key={proj.id} clay className="space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-bold">{proj.title}</h2>
                  <p className="text-xs text-[#4E546C] mt-1">{proj.whyItMatters}</p>
                </div>
                <ProvenanceBadge provenance={proj.overallProvenance} />
              </div>

              <div className="grid md:grid-cols-2 gap-4 text-xs">
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DCCD] p-4 space-y-2">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm">Architecture & Validation Plan</strong>
                    {proj.researchBrief && <ProvenanceBadge provenance={proj.researchBrief.adaptationProvenance} compact />}
                  </div>
                  {proj.researchBrief && (
                    <>
                      <p className="text-[#4E546C]">{proj.researchBrief.background}</p>
                      <ul className="space-y-1 text-[#1A1D2E]">
                        {proj.researchBrief.architectureStages.map((s) => (
                          <li key={s}>• {s}</li>
                        ))}
                      </ul>
                      <div className="pt-2 border-t border-[#E5DCCD]">
                        <strong>Testing & Limitations:</strong>
                        <ul className="mt-1 space-y-0.5 text-[#4E546C]">
                          {proj.researchBrief.validationAndTesting.map((v) => (
                            <li key={v}>✓ {v}</li>
                          ))}
                        </ul>
                      </div>
                    </>
                  )}
                </div>

                <div className="rounded-2xl bg-[#E6F6F4]/55 border border-[#B0DFDA] p-4 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm text-[#0F766E]">Verified Source Material</strong>
                    {proj.researchBrief && <ProvenanceBadge provenance={proj.researchBrief.sourceProvenance} compact />}
                  </div>
                  {proj.researchBrief?.verifiedSources.length ? (
                    <ul className="space-y-2">
                      {proj.researchBrief.verifiedSources.map((src) => (
                        <li key={src.url} className="rounded-xl bg-white border border-[#B0DFDA] p-2.5">
                          <a
                            href={src.url}
                            target="_blank"
                            rel="noreferrer"
                            className="font-semibold text-[#1D4ED8] hover:underline inline-flex items-center gap-1"
                          >
                            {src.title} <ExternalLink className="h-3 w-3" />
                          </a>
                          <p className="text-[11px] text-[#4E546C]">
                            {src.publisher} · Kind: {src.kind} · Verified {src.lastVerified}
                          </p>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-[#4E546C]">Use official documentation & public datasets listed below.</p>
                  )}

                  <div className="pt-2 border-t border-[#B0DFDA] space-y-1">
                    <strong>Difficulty Variants:</strong>
                    <p>• <strong>Beginner:</strong> {proj.variants.beginner}</p>
                    <p>• <strong>Intermediate:</strong> {proj.variants.intermediate}</p>
                    <p>• <strong>Advanced:</strong> {proj.variants.advanced}</p>
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap justify-between items-center gap-2 pt-2 border-t border-[#E5DCCD] text-xs">
                <span className="text-[#4E546C]">
                  <strong>Deliverable:</strong> {proj.deliverable}
                </span>
                <PillButton
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    navigate(
                      `/portfolio?title=${encodeURIComponent(proj.title)}&skills=${encodeURIComponent(proj.skillsDeveloped.join(', '))}&tools=${encodeURIComponent(proj.tools.join(', '))}`,
                    )
                  }
                >
                  Document Completed Build in Portfolio
                </PillButton>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* Curated Verified Sources Library */}
      <Card>
        <h3 className="font-display text-lg font-bold flex items-center gap-2 mb-3">
          <ShieldCheck className="h-5 w-5 text-[#0F766E]" /> Curated Verified Public Standards & Datasets
        </h3>
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {sources.map((s) => (
            <a
              key={s.id}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="rounded-2xl border border-[#E5DCCD] bg-[#FAF7F2] hover:bg-white p-3.5 text-xs space-y-1 transition-colors"
            >
              <div className="flex items-center justify-between gap-1 font-bold text-[#1D4ED8]">
                <span className="flex items-center gap-1.5">
                  <BookOpen className="h-3.5 w-3.5 shrink-0" /> {s.title}
                </span>
                <ExternalLink className="h-3 w-3 shrink-0" />
              </div>
              <p className="text-[#4E546C]">{s.summary}</p>
              <p className="text-[11px] text-[#666D86]">
                {s.publisher} · Verified {s.lastVerified}
              </p>
            </a>
          ))}
        </div>
      </Card>
    </div>
  );
}
