import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { CheckCircle2, Circle, Clock, ExternalLink, GitBranch, RefreshCw, Target } from 'lucide-react';
import { Card, EmptyState, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { ProvenanceBadge } from '../../components/ui/Badges';
import { api } from '../../lib/api';
import { useApp } from '../../lib/authContext';
import type { RoadmapTask } from '@shared/types';

export function RoadmapPage() {
  const { workspace, refreshWorkspace, pushToast } = useApp();
  const navigate = useNavigate();

  const activeRoadmap = workspace?.roadmaps[0];
  const [weeklyHours, setWeeklyHours] = useState(
    activeRoadmap?.weeklyHours || workspace?.profile.weeklyHours || 10,
  );
  const [timelineWeeks, setTimelineWeeks] = useState(
    activeRoadmap?.timelineWeeks || workspace?.profile.timelineWeeks || 10,
  );
  const [replanReason, setReplanReason] = useState('');
  const [busy, setBusy] = useState(false);

  async function generateInitial() {
    setBusy(true);
    try {
      await api.generateRoadmap({ weeklyHours, timelineWeeks });
      await refreshWorkspace();
      pushToast('success', 'Personalized roadmap generated around your weekly hours!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Could not generate roadmap.');
    } finally {
      setBusy(false);
    }
  }

  async function replan() {
    setBusy(true);
    try {
      await api.replanRoadmap({
        targetGoalId: workspace?.targetGoals[0]?.id,
        weeklyHours,
        timelineWeeks,
        replanReason: replanReason.trim() || undefined,
      });
      await refreshWorkspace();
      setReplanReason('');
      pushToast('success', 'Roadmap re-planned while preserving your completed tasks!');
    } catch (err) {
      pushToast('error', err instanceof Error ? err.message : 'Re-plan failed.');
    } finally {
      setBusy(false);
    }
  }

  async function toggleTask(task: RoadmapTask) {
    if (!activeRoadmap) return;
    const nextStatus = task.status === 'done' ? 'todo' : 'done';
    await api.updateTaskStatus(activeRoadmap.id, task.id, nextStatus);
    await refreshWorkspace();
    pushToast('info', nextStatus === 'done' ? `Completed: ${task.title}` : `Reopened: ${task.title}`);
  }

  if (!activeRoadmap) {
    return (
      <div className="space-y-6">
        <SectionHeader
          eyebrow="Execution Plan"
          title="Personalised Roadmap"
          accentWord="Roadmap"
          subtitle="Dependency-ordered, free-first tasks built strictly from your Target Lab gaps and weekly availability."
        />
        {workspace?.targetGoals[0] ? (
          <Card clay className="max-w-xl mx-auto text-center space-y-4">
            <h2 className="font-display text-xl font-bold">
              Ready to schedule your plan for {workspace.targetGoals[0].roleTitle}
            </h2>
            <p className="text-sm text-[#4E546C]">
              Skips skills you already demonstrated and schedules free curated resources within your {weeklyHours}h/week budget.
            </p>
            <PillButton loading={busy} onClick={generateInitial}>
              Generate Roadmap Now
            </PillButton>
          </Card>
        ) : (
          <EmptyState
            icon={<Target className="h-6 w-6" />}
            title="Set a target in Target Lab first"
            description="Your roadmap builds directly from real Target Lab gaps and dependencies so nothing is generic."
            action={<PillButton onClick={() => navigate('/target-lab')}>Open Target Lab</PillButton>}
          />
        )}
      </div>
    );
  }

  const allTasks = activeRoadmap.stages.flatMap((s) => s.tasks);
  const doneCount = allTasks.filter((t) => t.status === 'done').length;

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow="Free-First Execution Plan"
        title="Adaptive Roadmap"
        accentWord="Roadmap"
        subtitle={`Target: ${activeRoadmap.roleTitle} · ${doneCount} of ${allTasks.length} tasks done (${activeRoadmap.totalPlannedHours}h planned)`}
        rightSlot={<ProvenanceBadge provenance={activeRoadmap.provenance} />}
      />

      {/* Re-plan Controls */}
      <Card clay>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="grid sm:grid-cols-3 gap-3 flex-1">
            <div>
              <label htmlFor="rm-hours" className="block text-xs font-semibold mb-1">
                Weekly Hours Budget
              </label>
              <input
                id="rm-hours"
                type="number"
                min={1}
                max={60}
                value={weeklyHours}
                onChange={(e) => setWeeklyHours(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="rm-weeks" className="block text-xs font-semibold mb-1">
                Timeline (Weeks)
              </label>
              <input
                id="rm-weeks"
                type="number"
                min={2}
                max={52}
                value={timelineWeeks}
                onChange={(e) => setTimelineWeeks(Number(e.target.value))}
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
            <div>
              <label htmlFor="rm-reason" className="block text-xs font-semibold mb-1">
                Change Reason (optional)
              </label>
              <input
                id="rm-reason"
                value={replanReason}
                onChange={(e) => setReplanReason(e.target.value)}
                placeholder="e.g., Semester exams started"
                className="w-full rounded-xl border border-[#DDD3C3] px-3 py-2 text-sm bg-[#FAF7F2]"
              />
            </div>
          </div>
          <PillButton type="button" loading={busy} onClick={replan}>
            <RefreshCw className="h-4 w-4" /> Re-plan Schedule
          </PillButton>
        </div>

        {activeRoadmap.lastDiffSummary && (
          <div role="status" className="mt-4 rounded-xl bg-[#E6F6F4] border border-[#99DBD4] px-3.5 py-2.5 text-xs text-[#0F766E]">
            <strong>Re-plan Diff:</strong> {activeRoadmap.lastDiffSummary}
          </div>
        )}

        {activeRoadmap.skippedDemonstratedSkills.length > 0 && (
          <p className="mt-3 text-xs text-[#4E546C]">
            <strong>Skipped (already evidenced):</strong> {activeRoadmap.skippedDemonstratedSkills.join(', ')}
          </p>
        )}
      </Card>

      {/* Stages & Tasks */}
      <div className="space-y-5">
        {activeRoadmap.stages.map((stage) => (
          <Card key={stage.id} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#E5DCCD]">
              <div>
                <h2 className="font-display text-lg font-bold text-[#1A1D2E]">{stage.title}</h2>
                <p className="text-xs text-[#4E546C]">Milestone: {stage.milestone}</p>
              </div>
              <span className="font-mono-code text-xs rounded-full bg-[#F2ECE2] px-3 py-1 font-semibold">
                {stage.tasks.filter((t) => t.status === 'done').length}/{stage.tasks.length} done
              </span>
            </div>

            <div className="space-y-3">
              {stage.tasks.map((task) => {
                const isDone = task.status === 'done';
                return (
                  <div
                    key={task.id}
                    className={`rounded-2xl border p-4 transition-colors ${
                      isDone ? 'bg-[#E6F6F4]/55 border-[#99DBD4]' : 'bg-[#FAF7F2] border-[#E5DCCD]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <button
                        type="button"
                        onClick={() => toggleTask(task)}
                        aria-label={isDone ? `Mark ${task.title} incomplete` : `Mark ${task.title} done`}
                        className="mt-0.5 text-[#0F766E] hover:scale-105 transition-transform cursor-pointer"
                      >
                        {isDone ? (
                          <CheckCircle2 className="h-5 w-5 fill-[#0F766E] text-white" />
                        ) : (
                          <Circle className="h-5 w-5 text-[#666D86]" />
                        )}
                      </button>
                      <div className="flex-1 space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <h3 className={`font-semibold text-sm ${isDone ? 'line-through text-[#4E546C]' : 'text-[#1A1D2E]'}`}>
                            {task.title}
                          </h3>
                          <div className="flex items-center gap-2 text-xs">
                            <span className="inline-flex items-center gap-1 rounded-full bg-white border border-[#DDD3C3] px-2.5 py-0.5 font-mono-code">
                              <Clock className="h-3 w-3" /> Week {task.weekNumber} · {task.estimatedHours}h
                            </span>
                            <ProvenanceBadge provenance={task.provenance} compact />
                          </div>
                        </div>

                        <p className="text-xs text-[#4E546C]">{task.description}</p>
                        <p className="text-xs text-[#1D4E68]">
                          <strong>Why this task:</strong> {task.whyThisTask}
                        </p>

                        <div className="flex flex-wrap items-center gap-3 pt-1 text-xs">
                          {task.dependencies.length > 0 && (
                            <span className="inline-flex items-center gap-1 text-[#666D86]">
                              <GitBranch className="h-3 w-3" /> Prereqs: {task.dependencies.join(', ')}
                            </span>
                          )}
                          {task.resourceUrl ? (
                            <a
                              href={task.resourceUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1 font-semibold text-[#1D4ED8] hover:underline"
                            >
                              {task.resourceTitle} <ExternalLink className="h-3 w-3" />
                            </a>
                          ) : (
                            task.resourceTitle && <span className="text-[#4E546C]">{task.resourceTitle}</span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#666D86]">
                          <strong>Done criteria:</strong> {task.completionCriteria}
                        </p>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}
