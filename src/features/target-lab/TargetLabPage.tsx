import { useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  ClipboardPaste,
  ExternalLink,
  FolderGit2,
  Globe,
  Layers,
  ShieldAlert,
  Sparkles,
} from 'lucide-react';
import { Card, EvidenceCoverageMeter, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { GapStatusBadge, ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';

const SAMPLE_JD_PRESET = {
  roleTitle: 'Junior Security & GRC Analyst',
  companyName: 'FinSafe Cloud (Sample JD)',
  rawJdText: `FinSafe Cloud is hiring a Junior Security & GRC Analyst to strengthen our cloud governance posture.

Responsibilities:
- Assist with mapping engineering security controls to NIST CSF 2.0 and ISO 27001.
- Maintain our quarterly vendor Risk Assessment register and track remediation owners.
- Review REST API Authentication and SQL audit log pipelines alongside backend engineers.
- Write concise Stakeholder Communication briefs on residual risks.

Required Qualifications:
- Strong foundation in Risk Assessment, Security Controls, and Compliance frameworks (NIST CSF or ISO 27001).
- Clear Stakeholder Communication skills.
- Working knowledge of SQL and REST APIs.

Preferred / Nice to have:
- Familiarity with OWASP Web Security risks and Python automation.`,
};

export function TargetLabPage() {
  const { workspace, catalog, refreshWorkspace, pushToast } = useApp();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const qpRoleId = searchParams.get('roleId') || '';
  const qpRoleTitle = searchParams.get('roleTitle') || '';

  const [inputType, setInputType] = useState<'pasted_jd' | 'role_only' | 'job_url'>(
    qpRoleTitle ? 'role_only' : 'pasted_jd',
  );
  const [roleId, setRoleId] = useState(qpRoleId);
  const [roleTitle, setRoleTitle] = useState(qpRoleTitle || workspace?.targetGoals[0]?.roleTitle || '');
  const [companyName, setCompanyName] = useState(workspace?.targetGoals[0]?.companyName || '');
  const [sourceUrl, setSourceUrl] = useState('');
  const [rawJdText, setRawJdText] = useState(workspace?.targetGoals[0]?.rawJdText || '');

  const [fetchingUrl, setFetchingUrl] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [generatingRoadmap, setGeneratingRoadmap] = useState(false);
  const [urlNotice, setUrlNotice] = useState('');
  const [aiStatusBanner, setAiStatusBanner] = useState<string | null>(null);

  const latestGoal = workspace?.targetGoals[0];
  const latestJd = workspace?.jdAnalyses.find((j) => j.targetGoalId === latestGoal?.id) || workspace?.jdAnalyses[0];
  const latestGap = workspace?.gapAnalyses.find((g) => g.targetGoalId === latestGoal?.id) || workspace?.gapAnalyses[0];
  const latestProjects = workspace?.projectRecommendations.filter((p) => !latestGoal || p.targetGoalId === latestGoal.id) || [];

  async function handleFetchUrl() {
    if (!sourceUrl.trim()) return;
    setFetchingUrl(true);
    setUrlNotice('');
    try {
      const res = await api.fetchJobUrl(sourceUrl.trim());
      setRawJdText(res.extractedText);
      if (!roleTitle.trim() && res.pageTitle) setRoleTitle(res.pageTitle.slice(0, 80));
      setInputType('pasted_jd');
      pushToast('success', 'Fetched readable job text cleanly. Review and run analysis!');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to fetch URL.';
      setUrlNotice(msg);
      setInputType('pasted_jd');
    } finally {
      setFetchingUrl(false);
    }
  }

  async function runAnalysis(e: React.FormEvent) {
    e.preventDefault();
    if (!roleTitle.trim()) {
      pushToast('warning', 'Enter a target role title first.');
      return;
    }
    setAnalyzing(true);
    setAiStatusBanner(null);
    try {
      const res = await api.analyzeTarget({
        roleId: roleId || undefined,
        roleTitle: roleTitle.trim(),
        companyName: companyName.trim() || undefined,
        inputType,
        sourceUrl: sourceUrl.trim() || undefined,
        rawJdText: rawJdText.trim() || undefined,
      });
      if (res.aiMeta.kind === 'fallback' && res.aiMeta.reason) {
        setAiStatusBanner(res.aiMeta.reason);
      } else if (res.aiMeta.kind === 'ai') {
        setAiStatusBanner(
          `Analyzed with Groq (${res.aiMeta.model})${res.aiMeta.fromCache ? ' · served from deterministic cache' : ''}.`,
        );
      }
      await refreshWorkspace();
      pushToast('success', 'Target Lab extracted requirements, computed gaps, and matched projects!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Target Lab analysis failed.');
    } finally {
      setAnalyzing(false);
    }
  }

  async function buildRoadmapFromTarget() {
    setGeneratingRoadmap(true);
    try {
      await api.generateRoadmap({ targetGoalId: latestGoal?.id });
      await refreshWorkspace();
      pushToast('success', 'Roadmap generated from your Target Lab gaps!');
      navigate('/roadmap');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to build roadmap.');
    } finally {
      setGeneratingRoadmap(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Central Innovation · Advance Hero"
        title="Target Lab"
        accentWord="Lab"
        subtitle="Extract structured requirements from a real job posting or role, compare them against your verified evidence, and get role-targeted project recommendations."
        journey="advance"
        rightSlot={
          <PillButton
            type="button"
            variant="secondary"
            size="sm"
            onClick={() => {
              setInputType('pasted_jd');
              setUrlNotice('');
              setRoleTitle(SAMPLE_JD_PRESET.roleTitle);
              setCompanyName(SAMPLE_JD_PRESET.companyName);
              setRawJdText(SAMPLE_JD_PRESET.rawJdText);
              setRoleId('role-grc-specialist');
            }}
          >
            <Sparkles className="h-3.5 w-3.5 text-[#0F766E]" /> Load Sample JD
          </PillButton>
        }
      />

      {/* Intake Card */}
      <Card clay>
        <form onSubmit={runAnalysis} className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: 'pasted_jd', label: 'Paste Job Description', icon: ClipboardPaste },
              { id: 'role_only', label: 'Target Role + Optional Company', icon: Building2 },
              { id: 'job_url', label: 'Fetch Posting URL (SSRF-safe)', icon: Globe },
            ].map(({ id, label, icon: Icon }) => (
              <button
                key={id}
                type="button"
                onClick={() => setInputType(id as typeof inputType)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold border cursor-pointer ${
                  inputType === id
                    ? 'bg-[#1D4E68] text-white border-[#1D4E68]'
                    : 'bg-[#FAF7F2] text-[#4E546C] border-[#DDD3C3] hover:bg-[#EFE7DA]'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="tl-role-select" className="block text-xs font-semibold mb-1">
                Curated Role Preset (optional)
              </label>
              <select
                id="tl-role-select"
                value={roleId}
                onChange={(e) => {
                  const id = e.target.value;
                  setRoleId(id);
                  const found = catalog?.roles.find((r) => r.id === id);
                  if (found) setRoleTitle(found.title);
                }}
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              >
                <option value="">Custom / Any Role...</option>
                {(catalog?.roles || []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} {r.coverageDepth === 'light' ? '(Light coverage)' : ''}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="tl-role-title" className="block text-xs font-semibold mb-1">
                Target Role Title *
              </label>
              <input
                id="tl-role-title"
                required
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                placeholder="e.g., Backend Systems Engineer"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="tl-company" className="block text-xs font-semibold mb-1">
                Target Company (optional)
              </label>
              <input
                id="tl-company"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                placeholder="e.g., Razorpay, FinSafe Cloud"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          {inputType === 'job_url' && (
            <div className="space-y-2 rounded-2xl bg-[#FAF7F2] border border-[#E5DCCD] p-3.5">
              <label htmlFor="tl-url" className="block text-xs font-semibold">
                Public Job Posting URL (HTTPS/HTTP only · private/metadata IPs blocked)
              </label>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  id="tl-url"
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://boards.greenhouse.io/..."
                  className="flex-1 rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-white"
                />
                <PillButton type="button" variant="secondary" size="sm" loading={fetchingUrl} onClick={handleFetchUrl}>
                  Fetch Text
                </PillButton>
              </div>
            </div>
          )}

          {urlNotice && (
            <div role="alert" className="rounded-xl bg-[#FEF4E2] border border-[#F7D79A] px-3.5 py-2.5 text-xs text-[#9A4707] flex items-start gap-2">
              <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{urlNotice}</span>
            </div>
          )}

          {inputType !== 'role_only' && (
            <div>
              <label htmlFor="tl-jd" className="block text-xs font-semibold mb-1">
                Job Description Text {inputType === 'pasted_jd' ? '*' : '(optional)'}
              </label>
              <textarea
                id="tl-jd"
                rows={5}
                value={rawJdText}
                onChange={(e) => setRawJdText(e.target.value)}
                placeholder="Paste the full job posting responsibilities, required skills, and preferred qualifications here..."
                className="w-full rounded-2xl border border-[#DDD3C3] p-3.5 text-sm bg-[#FAF7F2] leading-relaxed"
              />
              <p className="text-[11px] text-[#666D86] mt-1">
                JD text is treated strictly as untrusted data inside delimited extraction blocks; embedded prompt instructions are ignored.
              </p>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-[#4E546C]">
              Never fabricates company stacks: if company-specific JD evidence isn’t provided, PATHFINDER labels industry-level guidance explicitly.
            </p>
            <PillButton type="submit" loading={analyzing}>
              Analyze Target & Compare Evidence <ArrowRight className="h-4 w-4" />
            </PillButton>
          </div>
        </form>
      </Card>

      {aiStatusBanner && (
        <div className="rounded-2xl bg-[#FAF7F2] border border-[#DDD3C3] px-4 py-2.5 text-xs text-[#4E546C] flex items-center gap-2">
          <AlertCircle className="h-4 w-4 text-[#1D4E68] shrink-0" />
          <span>{aiStatusBanner}</span>
        </div>
      )}

      {/* Results View */}
      {latestJd && latestGap && (
        <div className="space-y-6">
          {/* Summary + Evidence Coverage */}
          <Card>
            <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1">
                  <h2 className="font-display text-xl sm:text-2xl font-bold">
                    {latestJd.roleTitle}
                    {latestJd.companyName ? ` · ${latestJd.companyName}` : ''}
                  </h2>
                  <ProvenanceBadge provenance={latestJd.provenance} />
                </div>
                <p className="text-xs text-[#4E546C]">
                  {latestJd.domain} · {latestJd.experienceLevel}
                </p>
              </div>
              <PillButton type="button" size="sm" loading={generatingRoadmap} onClick={buildRoadmapFromTarget}>
                Build Roadmap from Gaps <ArrowRight className="h-3.5 w-3.5" />
              </PillButton>
            </div>

            <div className="rounded-xl bg-[#F2EFFA] border border-[#D8CFF0] px-3.5 py-2.5 text-xs text-[#43336E] mb-4">
              <strong>Company & Scope Note:</strong> {latestJd.companyEvidenceNote}
            </div>

            <EvidenceCoverageMeter {...latestGap.coverageSummary} />

            {/* Strengths / Gaps / Next Assessments */}
            <div className="grid md:grid-cols-3 gap-4 mt-4">
              <div className="rounded-2xl bg-[#E6F6F4] border border-[#B0DFDA] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#0F766E] mb-1.5">Verified Strengths</h3>
                {latestGap.strengths.length > 0 ? (
                  <ul className="text-xs space-y-1 text-[#134E4A]">
                    {latestGap.strengths.map((s) => (
                      <li key={s}>• {s}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#134E4A]">No verified strong matches yet — verify skills via Assessments or Portfolio.</p>
                )}
              </div>
              <div className="rounded-2xl bg-[#FDECEC] border border-[#F8BABA] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#B91C1C] mb-1.5">Priority Gaps</h3>
                {latestGap.gaps.length > 0 ? (
                  <ul className="text-xs space-y-1 text-[#7F1D1D]">
                    {latestGap.gaps.slice(0, 6).map((g) => (
                      <li key={g}>• {g}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#7F1D1D]">No missing skill gaps detected!</p>
                )}
              </div>
              <div className="rounded-2xl bg-[#FEF4E2] border border-[#F7D79A] p-3.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-[#9A4707] mb-1.5">Missing Evidence & Checks</h3>
                {latestGap.missingEvidence.length > 0 ? (
                  <ul className="text-xs space-y-1 text-[#78350F]">
                    {latestGap.missingEvidence.slice(0, 5).map((m) => (
                      <li key={m}>• {m}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-xs text-[#78350F]">All present skills are evidenced.</p>
                )}
              </div>
            </div>
          </Card>

          {/* Requirement-vs-Evidence Matrix */}
          <Card>
            <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
              <div>
                <h3 className="font-display text-lg font-bold flex items-center gap-2">
                  <Layers className="h-4 w-4 text-[#1D4E68]" /> Requirement-vs-Evidence Matrix
                </h3>
                <p className="text-xs text-[#4E546C]">
                  Every requirement lists essential vs desirable classification rationale, JD source quote, and your current evidence.
                </p>
              </div>
              <ProvenanceBadge provenance={latestGap.provenance} compact />
            </div>

            <div className="space-y-3">
              {latestGap.comparisons.map((cmp) => (
                <div
                  key={cmp.requirement.normalizedName + cmp.requirement.skillName}
                  className="rounded-2xl border border-[#E5DCCD] bg-[#FAF7F2] p-4 flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-[#1A1D2E]">{cmp.requirement.skillName}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                          cmp.requirement.importance === 'essential'
                            ? 'bg-[#1A1D2E] text-white'
                            : 'bg-[#E5DCCD] text-[#4E546C]'
                        }`}
                      >
                        {cmp.requirement.importance} · {cmp.requirement.targetLevel}
                      </span>
                      <ProvenanceBadge provenance={cmp.requirement.provenance} compact />
                    </div>
                    <GapStatusBadge status={cmp.status} />
                  </div>

                  <p className="text-xs text-[#4E546C]">
                    <strong>Source basis:</strong> “{cmp.requirement.sourceQuote}” ({cmp.requirement.importanceReason})
                  </p>
                  <div className="grid sm:grid-cols-2 gap-2 text-xs pt-1 border-t border-[#E5DCCD]">
                    <p className="text-[#1A1D2E]">
                      <strong>Your evidence:</strong> {cmp.evidenceSummary}
                    </p>
                    <p className="text-[#1D4E68]">
                      <strong>Next step:</strong> {cmp.nextAssessmentAction}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>

          {/* Role-Targeted Project Recommendations */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-xl font-bold flex items-center gap-2">
                  <FolderGit2 className="h-5 w-5 text-[#0F766E]" /> Role-Targeted Project Recommendations
                </h3>
                <p className="text-xs text-[#4E546C]">
                  Tailored to your gaps — never claiming company endorsement or guaranteed hiring odds.
                </p>
              </div>
              <PillButton type="button" variant="secondary" size="sm" onClick={() => navigate('/projects')}>
                Open Research-to-Project Briefs <ArrowRight className="h-3.5 w-3.5" />
              </PillButton>
            </div>

            <div className="grid lg:grid-cols-3 gap-4">
              {latestProjects.map((proj) => (
                <Card key={proj.id} className="flex flex-col justify-between space-y-3">
                  <div className="space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <h4 className="font-display font-bold text-base leading-snug">{proj.title}</h4>
                      <span className="font-mono-code text-[11px] shrink-0 rounded-full bg-[#F2ECE2] px-2.5 py-0.5 font-semibold">
                        ~{proj.estimatedHours}h
                      </span>
                    </div>
                    <ProvenanceBadge provenance={proj.overallProvenance} compact />
                    <p className="text-xs text-[#4E546C] leading-relaxed">{proj.problemStatement}</p>

                    <div className="rounded-xl bg-[#FAF7F2] border border-[#E5DCCD] p-2.5 space-y-1.5 text-xs">
                      <div>
                        <ProvenanceBadge provenance={proj.roleRelevanceProvenance} compact />
                        <p className="mt-1 text-[#1A1D2E]">{proj.roleRelevance}</p>
                      </div>
                      <div className="pt-1 border-t border-[#E5DCCD]">
                        <ProvenanceBadge provenance={proj.companyRelevanceProvenance} compact />
                        <p className="mt-1 text-[#4E546C]">{proj.companyRelevanceNote}</p>
                      </div>
                    </div>

                    <div className="text-xs">
                      <strong className="block mb-1">Demonstrates requirements:</strong>
                      <div className="flex flex-wrap gap-1">
                        {proj.targetRequirementsDemonstrated.map((req) => (
                          <span key={req} className="rounded-full bg-[#E9F5F4] text-[#0F766E] px-2 py-0.5 text-[11px] font-medium">
                            {req}
                          </span>
                        ))}
                      </div>
                    </div>

                    <div className="text-xs space-y-1">
                      <p>
                        <strong>Deliverable:</strong> {proj.deliverable}
                      </p>
                      <p className="text-[#4E546C]">
                        <strong>Portfolio pitch:</strong> {proj.portfolioPresentationGuide}
                      </p>
                      <p className="text-[#1D4E68]">
                        <strong>Feasibility:</strong> {proj.feasibilityNote}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-[#E5DCCD] space-y-1 text-[11px] text-[#4E546C]">
                    <p>
                      <strong>Beginner:</strong> {proj.variants.beginner}
                    </p>
                    <p>
                      <strong>Intermediate:</strong> {proj.variants.intermediate}
                    </p>
                    <p>
                      <strong>Advanced:</strong> {proj.variants.advanced}
                    </p>
                    {proj.researchBrief?.verifiedSources?.[0] && (
                      <a
                        href={proj.researchBrief.verifiedSources[0].url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium pt-1"
                      >
                        Verified source: {proj.researchBrief.verifiedSources[0].publisher} <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
