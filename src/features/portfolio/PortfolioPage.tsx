import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { ExternalLink, FolderGit2, Plus, ShieldAlert, Sparkles, Trash2 } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';

export function PortfolioPage() {
  const { workspace, refreshWorkspace, pushToast } = useApp();
  const [searchParams] = useSearchParams();

  const [title, setTitle] = useState(searchParams.get('title') || '');
  const [targetRoleTitle, setTargetRoleTitle] = useState(workspace?.targetGoals[0]?.roleTitle || '');
  const [problemStatement, setProblemStatement] = useState('');
  const [toolsText, setToolsText] = useState(searchParams.get('tools') || '');
  const [userContribution, setUserContribution] = useState('');
  const [implementationSummary, setImplementationSummary] = useState('');
  const [resultsAndValidation, setResultsAndValidation] = useState('');
  const [evidenceUrl, setEvidenceUrl] = useState('');
  const [skillsText, setSkillsText] = useState(searchParams.get('skills') || '');
  const [improvementAreas, setImprovementAreas] = useState('');
  const [requestAIPolish, setRequestAIPolish] = useState(true);
  const [saving, setSaving] = useState(false);

  async function submitPortfolio(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    try {
      const splitCsv = (s: string) =>
        s
          .split(',')
          .map((x) => x.trim())
          .filter(Boolean);

      await api.createPortfolioItem({
        title,
        targetRoleTitle: targetRoleTitle || undefined,
        problemStatement,
        toolsUsed: splitCsv(toolsText),
        userContribution,
        implementationSummary,
        resultsAndValidation,
        evidenceLinks: evidenceUrl.trim() ? [evidenceUrl.trim()] : [],
        skillsDemonstrated: splitCsv(skillsText),
        improvementAreas,
        requestAIPolish,
      });

      setTitle('');
      setProblemStatement('');
      setToolsText('');
      setUserContribution('');
      setImplementationSummary('');
      setResultsAndValidation('');
      setEvidenceUrl('');
      setSkillsText('');
      setImprovementAreas('');
      await refreshWorkspace();
      pushToast('success', 'Portfolio proof saved! Demonstrated skills upgraded to Project-Supported.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to save portfolio item.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Honest Proof of Work"
        title="Portfolio Builder"
        accentWord="Portfolio"
        subtitle="Document real builds with your exact contribution and observed test results. Upgrades demonstrated skills to Project-Supported."
      />

      {/* Anti-fabrication Guard Banner */}
      <div className="rounded-2xl bg-[#FEF4E2] border border-[#F7D79A] px-4 py-3 text-xs text-[#9A4707] flex items-start gap-2.5">
        <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
        <span>
          <strong>Honesty Guardrail:</strong> Enter only real contributions, tools, and verified results you can defend in an interview. AI wording assistance uses strictly your entered facts and never invents metrics or credentials.
        </span>
      </div>

      {/* Add Portfolio Proof Form */}
      <Card clay>
        <form onSubmit={submitPortfolio} className="space-y-4">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-title" className="block text-xs font-semibold mb-1">
                Project Title *
              </label>
              <input
                id="pf-title"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., NIST CSF 2.0 Controls Audit & Risk Register"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="pf-role" className="block text-xs font-semibold mb-1">
                Target Role Relevance
              </label>
              <input
                id="pf-role"
                value={targetRoleTitle}
                onChange={(e) => setTargetRoleTitle(e.target.value)}
                placeholder="e.g., Junior Security & GRC Analyst"
                className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-prob" className="block text-xs font-semibold mb-1">
                Problem Solved *
              </label>
              <textarea
                id="pf-prob"
                required
                rows={2}
                value={problemStatement}
                onChange={(e) => setProblemStatement(e.target.value)}
                placeholder="What specific problem or risk did this build address?"
                className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="pf-contrib" className="block text-xs font-semibold mb-1">
                Your Exact Individual Contribution *
              </label>
              <textarea
                id="pf-contrib"
                required
                rows={2}
                value={userContribution}
                onChange={(e) => setUserContribution(e.target.value)}
                placeholder="What did YOU personally design, implement, or verify?"
                className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="pf-impl" className="block text-xs font-semibold mb-1">
                Implementation Summary *
              </label>
              <textarea
                id="pf-impl"
                required
                rows={2}
                value={implementationSummary}
                onChange={(e) => setImplementationSummary(e.target.value)}
                placeholder="Key architecture steps or methodology used..."
                className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="pf-results" className="block text-xs font-semibold mb-1">
                Observed Results & Validation *
              </label>
              <textarea
                id="pf-results"
                required
                rows={2}
                value={resultsAndValidation}
                onChange={(e) => setResultsAndValidation(e.target.value)}
                placeholder="e.g., 14 automated unit tests passing; identified 3 broken access gaps"
                className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="pf-skills" className="block text-xs font-semibold mb-1">
                Skills Demonstrated (comma-separated) *
              </label>
              <input
                id="pf-skills"
                required
                value={skillsText}
                onChange={(e) => setSkillsText(e.target.value)}
                placeholder="e.g., Risk Assessment, SQL"
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="pf-tools" className="block text-xs font-semibold mb-1">
                Tools Used (comma-separated) *
              </label>
              <input
                id="pf-tools"
                required
                value={toolsText}
                onChange={(e) => setToolsText(e.target.value)}
                placeholder="e.g., TypeScript, Postgres, NIST CSF"
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="pf-link" className="block text-xs font-semibold mb-1">
                Repo / Artifact Link (optional)
              </label>
              <input
                id="pf-link"
                type="url"
                value={evidenceUrl}
                onChange={(e) => setEvidenceUrl(e.target.value)}
                placeholder="https://github.com/..."
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
              <input
                type="checkbox"
                checked={requestAIPolish}
                onChange={(e) => setRequestAIPolish(e.target.checked)}
              />
              <Sparkles className="h-3.5 w-3.5 text-[#B45309]" />
              Draft honest role-tailored phrasing from my facts (uses AI if enabled)
            </label>
            <PillButton type="submit" loading={saving}>
              <Plus className="h-4 w-4" /> Save Portfolio Proof
            </PillButton>
          </div>
        </form>
      </Card>

      {/* Saved Portfolio Items */}
      <div className="space-y-4">
        {(workspace?.portfolioItems || []).map((item) => (
          <Card key={item.id} className="space-y-3">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="font-display text-lg font-bold flex items-center gap-2">
                    <FolderGit2 className="h-4 w-4 text-[#0F766E]" /> {item.title}
                  </h2>
                  {item.provenance && <ProvenanceBadge provenance={item.provenance} compact />}
                </div>
                {item.targetRoleTitle && (
                  <p className="text-xs text-[#4E546C]">Targeted for: {item.targetRoleTitle}</p>
                )}
              </div>
              <button
                type="button"
                onClick={async () => {
                  await api.deletePortfolioItem(item.id);
                  await refreshWorkspace();
                }}
                aria-label={`Delete ${item.title}`}
                className="text-[#4E546C] hover:text-[#B91C1C] p-1 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            {item.aiPolishedSummary && (
              <div className="rounded-xl bg-[#FEF4E2]/55 border border-[#F7D79A] p-3 text-xs text-[#1A1D2E]">
                <strong>Polished Summary (from your entered facts):</strong> {item.aiPolishedSummary}
              </div>
            )}

            <div className="grid sm:grid-cols-2 gap-3 text-xs">
              <p>
                <strong>Problem:</strong> {item.problemStatement}
              </p>
              <p>
                <strong>Contribution:</strong> {item.userContribution}
              </p>
              <p>
                <strong>Implementation:</strong> {item.implementationSummary}
              </p>
              <p>
                <strong>Validation / Results:</strong> {item.resultsAndValidation}
              </p>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E5DCCD] text-xs">
              <div className="flex flex-wrap gap-1.5">
                {item.skillsDemonstrated.map((sk) => (
                  <span key={sk} className="rounded-full bg-[#E6F6F4] text-[#0F766E] px-2.5 py-0.5 font-semibold">
                    {sk} · project_supported
                  </span>
                ))}
              </div>
              {item.evidenceLinks[0] && (
                <a
                  href={item.evidenceLinks[0]}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-[#1D4ED8] hover:underline font-medium"
                >
                  View Artifact <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
