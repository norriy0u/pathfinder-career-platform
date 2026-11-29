import { useState } from 'react';
import { Mic, Send, ShieldAlert } from 'lucide-react';
import { Card, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';

export function InterviewPage() {
  const { workspace, refreshWorkspace, pushToast } = useApp();
  const [roleTitle, setRoleTitle] = useState(workspace?.targetGoals[0]?.roleTitle || '');
  const [companyName, setCompanyName] = useState(workspace?.targetGoals[0]?.companyName || '');
  const [creating, setCreating] = useState(false);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [gradingId, setGradingId] = useState<string | null>(null);

  const session = workspace?.interviewSessions[0];

  async function generateSet() {
    setCreating(true);
    try {
      await api.generateInterview({
        targetGoalId: workspace?.targetGoals[0]?.id,
        roleTitle: roleTitle.trim() || undefined,
        companyName: companyName.trim() || undefined,
      });
      await refreshWorkspace();
      pushToast('success', 'Generated role-tied practice interview prompts.');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Unable to generate questions.');
    } finally {
      setCreating(false);
    }
  }

  async function submitPracticeAnswer(sessionId: string, questionId: string) {
    const answer = (drafts[questionId] || '').trim();
    if (answer.length < 15) {
      pushToast('warning', 'Write at least 15 characters to get constructive feedback.');
      return;
    }
    setGradingId(questionId);
    try {
      await api.submitInterviewFeedback(sessionId, questionId, answer);
      await refreshWorkspace();
      pushToast('success', 'Mock answer feedback saved!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Feedback request failed.');
    } finally {
      setGradingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Mock Practice & Coaching"
        title="Interview Prep"
        accentWord="Prep"
        subtitle="Technical, situational, and behavioral practice prompts tied to your Target Lab requirements and portfolio projects."
      />

      <Card clay className="space-y-4">
        <div className="grid sm:grid-cols-3 gap-3 items-end">
          <div>
            <label htmlFor="int-role" className="block text-xs font-semibold mb-1">
              Target Role
            </label>
            <input
              id="int-role"
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              placeholder="e.g., Junior Security & GRC Analyst"
              className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
            />
          </div>
          <div>
            <label htmlFor="int-comp" className="block text-xs font-semibold mb-1">
              Company Context (optional)
            </label>
            <input
              id="int-comp"
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Optional"
              className="w-full rounded-xl border border-[#DDD3C3] px-3.5 py-2 text-sm bg-[#FAF7F2]"
            />
          </div>
          <PillButton type="button" loading={creating} onClick={generateSet}>
            <Mic className="h-4 w-4" /> Generate Practice Set
          </PillButton>
        </div>

        <div className="rounded-xl bg-[#F2EFFA] border border-[#D8CFF0] px-3.5 py-2.5 text-xs text-[#43336E] flex items-start gap-2">
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <span>
            <strong>Practice questions for this role:</strong> PATHFINDER never claims to know real or confidential company interview questions.
          </span>
        </div>
      </Card>

      {session && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold">
              Practice Set · {session.roleTitle}
              {session.companyName ? ` (${session.companyName})` : ''}
            </h2>
            <ProvenanceBadge provenance={session.provenance} />
          </div>

          {session.questions.map((q, idx) => (
            <Card key={q.id} className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#1D4E68]">
                  Q{idx + 1} · {q.category} · Tied to {q.tiedRequirement}
                </span>
              </div>
              <p className="text-sm font-semibold text-[#1A1D2E]">{q.question}</p>
              <p className="text-xs text-[#4E546C]">
                <strong>What strong answers include:</strong> {q.whatGoodLooksLike}
              </p>

              <textarea
                rows={3}
                value={drafts[q.id] ?? q.userDraftAnswer ?? ''}
                onChange={(e) => setDrafts((p) => ({ ...p, [q.id]: e.target.value }))}
                placeholder="Draft your spoken/written mock response here using STAR + concrete evidence..."
                aria-label={`Draft answer for question ${idx + 1}`}
                className="w-full rounded-xl border border-[#DDD3C3] p-3 text-sm bg-[#FAF7F2]"
              />
              <div className="flex justify-end">
                <PillButton
                  type="button"
                  size="sm"
                  loading={gradingId === q.id}
                  onClick={() => submitPracticeAnswer(session.id, q.id)}
                >
                  <Send className="h-3.5 w-3.5" /> Get Mock Feedback
                </PillButton>
              </div>

              {q.feedback && (
                <div className="rounded-2xl bg-[#FAF7F2] border border-[#E5DCCD] p-4 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <strong className="text-sm">Coach Feedback</strong>
                    <ProvenanceBadge provenance={q.feedback.provenance} compact />
                  </div>
                  <p className="text-[#0F766E]">
                    <strong>Strengths:</strong> {q.feedback.strengths.join(' · ')}
                  </p>
                  <p className="text-[#9A4707]">
                    <strong>Gaps to tighten:</strong> {q.feedback.missingPoints.join(' · ')}
                  </p>
                  <p className="text-[#1D4E68]">
                    <strong>Structure tip:</strong> {q.feedback.improvedStructureTip}
                  </p>
                </div>
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
