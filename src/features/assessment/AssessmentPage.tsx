import { useState } from 'react';
import { AlertCircle, CheckCircle2, ClipboardCheck, ShieldAlert } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { AssessmentAttempt } from '@shared/types';

interface ActiveItem {
  id: string;
  skillName: string;
  difficulty: 'beginner' | 'intermediate' | 'advanced';
  itemType: 'mcq' | 'scenario' | 'practical_challenge' | 'short_case';
  prompt: string;
  contextSnippet?: string;
  options?: string[];
  source: string;
}

export function AssessmentPage() {
  const { workspace, catalog, refreshWorkspace, pushToast } = useApp();
  const [selectedRoleId, setSelectedRoleId] = useState(
    workspace?.targetGoals[0]?.roleId || catalog?.roles[0]?.id || 'role-grc-specialist',
  );
  const [sessionItems, setSessionItems] = useState<ActiveItem[]>([]);
  const [ruleNote, setRuleNote] = useState('');
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [confidence, setConfidence] = useState<Record<string, number>>({});
  const [starting, setStarting] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [latestResult, setLatestResult] = useState<AssessmentAttempt | null>(
    workspace?.assessmentAttempts[0] || null,
  );

  async function startSession() {
    setStarting(true);
    setLatestResult(null);
    try {
      const res = await api.startAssessment(selectedRoleId);
      setSessionItems(res.items);
      setRuleNote(res.adaptiveRuleNote);
      setAnswers({});
      setConfidence({});
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to start assessment.');
    } finally {
      setStarting(false);
    }
  }

  async function submitSession(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const submissions = sessionItems.map((item) => ({
        itemId: item.id,
        answer: answers[item.id] ?? '0',
        confidenceRating: confidence[item.id] ?? 3,
      }));
      const res = await api.submitAssessment({ roleId: selectedRoleId, submissions });
      setLatestResult(res.attempt);
      setSessionItems([]);
      await refreshWorkspace();
      pushToast('success', 'Assessment scored & skill evidence upgraded to Assessed!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Failed to submit assessment.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Evidence Verification"
        title="Adaptive Skill Assessment"
        accentWord="Assessment"
        subtitle="Role-linked scenarios, practical code/log/risk mini-challenges, and confidence calibration. Upgrades assessed skills honestly."
      />

      {/* Setup Card */}
      <Card clay>
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div className="flex-1">
            <label htmlFor="assess-role" className="block text-xs font-semibold mb-1">
              Target Role Assessment Bank
            </label>
            <select
              id="assess-role"
              value={selectedRoleId}
              onChange={(e) => setSelectedRoleId(e.target.value)}
              className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2.5 text-sm bg-[#FAF7F2]"
            >
              {(catalog?.roles || []).map((r) => (
                <option key={r.id} value={r.id}>
                  {r.title} ({r.domain})
                </option>
              ))}
            </select>
          </div>
          <PillButton type="button" loading={starting} onClick={startSession}>
            <ClipboardCheck className="h-4 w-4" /> Start Adaptive Check
          </PillButton>
        </div>
        <p className="text-xs text-[#4E546C] mt-3">
          <strong>Honesty rule:</strong> Short quizzes verify conceptual checkpoints only — they never claim full professional competence. Pair with Portfolio projects for `project_supported` proof.
        </p>
      </Card>

      {/* Active Assessment Items */}
      {sessionItems.length > 0 && (
        <form onSubmit={submitSession} className="space-y-4">
          <div className="rounded-2xl bg-[#EBF2FE] border border-[#BDD4FC] px-4 py-3 text-xs text-[#1E3A8A]">
            {ruleNote}
          </div>

          {sessionItems.map((item, idx) => (
            <Card key={item.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1D4E68]">
                  Item {idx + 1} · {item.skillName} · {item.itemType.replace('_', ' ')}
                </span>
                <span className="rounded-full bg-[#F2ECE2] px-2.5 py-0.5 text-[11px] font-semibold capitalize">
                  {item.difficulty}
                </span>
              </div>

              <p className="text-sm font-medium text-[#1A1D2E]">{item.prompt}</p>

              {item.contextSnippet && (
                <pre className="font-mono-code text-xs bg-[#1A1D2E] text-[#FAF7F2] rounded-xl p-3.5 overflow-x-auto">
                  {item.contextSnippet}
                </pre>
              )}

              {item.options ? (
                <div className="space-y-2">
                  {item.options.map((opt, optIdx) => (
                    <label
                      key={opt}
                      className={`flex items-start gap-2.5 rounded-xl border p-3 text-sm cursor-pointer ${
                        answers[item.id] === String(optIdx)
                          ? 'border-[#0F766E] bg-[#E9F5F4]'
                          : 'border-[#E5DCCD] bg-[#FAF7F2]'
                      }`}
                    >
                      <input
                        type="radio"
                        name={`q-${item.id}`}
                        checked={answers[item.id] === String(optIdx)}
                        onChange={() => setAnswers((p) => ({ ...p, [item.id]: String(optIdx) }))}
                        className="mt-1"
                      />
                      <span>{opt}</span>
                    </label>
                  ))}
                </div>
              ) : (
                <textarea
                  rows={3}
                  required
                  value={answers[item.id] || ''}
                  onChange={(e) => setAnswers((p) => ({ ...p, [item.id]: e.target.value }))}
                  placeholder="Write your concise technical or GRC response..."
                  className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
                />
              )}

              <div className="flex items-center gap-3 pt-2 border-t border-[#EFE7DA] text-xs">
                <label htmlFor={`conf-${item.id}`} className="font-semibold text-[#4E546C]">
                  Self-confidence (1–5):
                </label>
                <input
                  id={`conf-${item.id}`}
                  type="range"
                  min={1}
                  max={5}
                  value={confidence[item.id] ?? 3}
                  onChange={(e) => setConfidence((p) => ({ ...p, [item.id]: Number(e.target.value) }))}
                />
                <span className="font-mono-code font-bold">{confidence[item.id] ?? 3}/5</span>
              </div>
            </Card>
          ))}

          <div className="flex justify-end">
            <PillButton type="submit" size="lg" loading={submitting}>
              Submit & Update Skill Evidence
            </PillButton>
          </div>
        </form>
      )}

      {/* Results Display */}
      {latestResult && sessionItems.length === 0 && (
        <Card clay className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-bold">Assessment Diagnostic: {latestResult.roleTitle}</h2>
              <p className="text-xs text-[#4E546C]">
                Adaptive trajectory: {latestResult.difficultyHistory.join(' → ')}
              </p>
            </div>
            <ProvenanceBadge provenance={latestResult.answers[0]?.provenance} />
          </div>

          <div className="rounded-xl bg-[#FEF4E2] border border-[#F7D79A] px-4 py-3 text-xs text-[#9A4707] flex items-start gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{latestResult.evidenceQualityNote}</span>
          </div>

          <div className="grid md:grid-cols-3 gap-3 text-xs">
            <div className="rounded-xl bg-[#E6F6F4] p-3">
              <strong className="text-[#0F766E] block mb-1">Strengths Observed</strong>
              {latestResult.strengths.length ? latestResult.strengths.join(', ') : 'None verified in this set yet'}
            </div>
            <div className="rounded-xl bg-[#FDECEC] p-3">
              <strong className="text-[#B91C1C] block mb-1">Improvement Areas</strong>
              {latestResult.improvementAreas.length ? latestResult.improvementAreas.join(', ') : 'No misses in checked set'}
            </div>
            <div className="rounded-xl bg-[#F1F5F9] p-3">
              <strong className="text-[#334155] block mb-1">Not Yet Assessed</strong>
              {latestResult.notYetAssessed.length ? latestResult.notYetAssessed.join(', ') : 'All core skills checked'}
            </div>
          </div>

          <div className="space-y-2.5">
            {latestResult.answers.map((ans) => (
              <div key={ans.itemId} className="rounded-xl border border-[#E5DCCD] bg-[#FAF7F2] p-3 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold flex items-center gap-1.5">
                    {ans.isCorrect ? (
                      <CheckCircle2 className="h-4 w-4 text-[#0F766E]" />
                    ) : (
                      <AlertCircle className="h-4 w-4 text-[#B91C1C]" />
                    )}
                    {ans.skillName} ({ans.difficulty})
                  </span>
                  <span className="text-[#666D86]">Confidence: {ans.confidenceRating}/5</span>
                </div>
                <p className="text-[#4E546C]">{ans.feedback}</p>
              </div>
            ))}
          </div>

          <p className="text-xs font-semibold text-[#1D4E68]">
            Next Recommended Exercise: {latestResult.nextRecommendedExercise}
          </p>
        </Card>
      )}
    </div>
  );
}
