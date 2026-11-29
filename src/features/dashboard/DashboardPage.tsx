import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Compass,
  FolderGit2,
  Map as MapIcon,
  Target,
} from 'lucide-react';
import { Card, EmptyState, EvidenceCoverageMeter, PillButton, SectionHeader } from '../../components/ui/DuskPaper';
import { EvidenceBadge } from '../../components/ui/Badges';
import { useApp } from '../../lib/authContext';

export function DashboardPage() {
  const { workspace } = useApp();
  const navigate = useNavigate();

  if (!workspace) return null;

  const { profile, skills, targetGoals, gapAnalyses, roadmaps, assessmentAttempts, portfolioItems, projectRecommendations } =
    workspace;

  const latestGoal = targetGoals[0];
  const latestGap = gapAnalyses.find((g) => g.targetGoalId === latestGoal?.id) || gapAnalyses[0];
  const activeRoadmap = roadmaps[0];
  const allTasks = activeRoadmap ? activeRoadmap.stages.flatMap((s) => s.tasks) : [];
  const doneTasks = allTasks.filter((t) => t.status === 'done').length;
  const openTasks = allTasks.filter((t) => t.status !== 'done' && t.status !== 'skipped');

  const verifiedSkillsCount = skills.filter(
    (s) => s.evidenceStatus === 'assessed' || s.evidenceStatus === 'demonstrated' || s.evidenceStatus === 'project_supported',
  ).length;

  const nextAction = !latestGoal
    ? profile.journeyMode === 'discover'
      ? { label: 'Explore Grounded Roles in Discover', to: '/discover' }
      : { label: 'Analyze a Role or JD in Target Lab', to: '/target-lab' }
    : !activeRoadmap
      ? { label: 'Generate Personalised Roadmap', to: '/roadmap' }
      : openTasks.length > 0
        ? { label: `Continue Week ${openTasks[0].weekNumber}: ${openTasks[0].title}`, to: '/roadmap' }
        : { label: 'Document Project Proof in Portfolio', to: '/portfolio' };

  return (
    <div className="space-y-6">
      <SectionHeader
        eyebrow={profile.journeyMode === 'discover' ? 'Sunrise Workspace' : 'Advance Workspace'}
        title={`Welcome back, ${profile.fullName ? profile.fullName.split(' ')[0] : 'Pathfinder'}`}
        accentWord={profile.fullName ? profile.fullName.split(' ')[0] : 'Pathfinder'}
        subtitle={`${profile.stageLabel} · ${profile.weeklyHours}h/week budget · ${profile.budgetPreference.replace('_', ' ')}`}
        journey={profile.journeyMode}
        rightSlot={
          <PillButton journey={profile.journeyMode} onClick={() => navigate(nextAction.to)}>
            {nextAction.label} <ArrowRight className="h-4 w-4" />
          </PillButton>
        }
      />

      {/* Pastel-Tinted Stat Tiles (Real DB Data Only) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#B0DFDA] bg-[#E9F5F4] p-4 space-y-1">
          <span className="text-xs font-bold text-[#0F766E] flex items-center gap-1.5">
            <Award className="h-4 w-4" /> Verified Skills
          </span>
          <p className="font-display text-2xl font-bold text-[#1A1D2E]">
            {verifiedSkillsCount} <span className="text-sm font-normal text-[#4E546C]">/ {skills.length} total</span>
          </p>
          <p className="text-[11px] text-[#134E4A]">Assessed, demonstrated, or project-supported</p>
        </div>

        <div className="rounded-2xl border border-[#BDD4FC] bg-[#EBF2FE] p-4 space-y-1">
          <span className="text-xs font-bold text-[#1D4ED8] flex items-center gap-1.5">
            <MapIcon className="h-4 w-4" /> Roadmap Tasks
          </span>
          <p className="font-display text-2xl font-bold text-[#1A1D2E]">
            {doneTasks} <span className="text-sm font-normal text-[#4E546C]">/ {allTasks.length} done</span>
          </p>
          <p className="text-[11px] text-[#1E3A8A]">
            {activeRoadmap ? `${activeRoadmap.weeklyHours}h/wk active plan` : 'No roadmap generated yet'}
          </p>
        </div>

        <div className="rounded-2xl border border-[#F7CBB4] bg-[#FFF1E8] p-4 space-y-1">
          <span className="text-xs font-bold text-[#C04A28] flex items-center gap-1.5">
            <ClipboardCheck className="h-4 w-4" /> Assessments
          </span>
          <p className="font-display text-2xl font-bold text-[#1A1D2E]">{assessmentAttempts.length}</p>
          <p className="text-[11px] text-[#9C3517]">Adaptive diagnostic sessions completed</p>
        </div>

        <div className="rounded-2xl border border-[#D8CFF0] bg-[#F2EFFA] p-4 space-y-1">
          <span className="text-xs font-bold text-[#5B4B8A] flex items-center gap-1.5">
            <FolderGit2 className="h-4 w-4" /> Portfolio Proof
          </span>
          <p className="font-display text-2xl font-bold text-[#1A1D2E]">{portfolioItems.length}</p>
          <p className="text-[11px] text-[#43336E]">{projectRecommendations.length} target recommendations queued</p>
        </div>
      </div>

      {/* Active Target & Evidence Coverage */}
      {latestGoal && latestGap ? (
        <Card clay className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold uppercase tracking-wider text-[#0F766E]">Active Target Goal</span>
              <h2 className="font-display text-xl font-bold">
                {latestGoal.roleTitle}
                {latestGoal.companyName ? ` · ${latestGoal.companyName}` : ''}
              </h2>
            </div>
            <div className="flex gap-2">
              <PillButton size="sm" variant="secondary" onClick={() => navigate('/target-lab')}>
                Inspect Gaps
              </PillButton>
              <PillButton size="sm" onClick={() => navigate('/assessment')}>
                Verify Skills
              </PillButton>
            </div>
          </div>

          <EvidenceCoverageMeter {...latestGap.coverageSummary} />
        </Card>
      ) : (
        <EmptyState
          icon={profile.journeyMode === 'discover' ? <Compass className="h-6 w-6" /> : <Target className="h-6 w-6" />}
          title={profile.journeyMode === 'discover' ? 'Start exploring grounded career families' : 'Analyze your first target role or JD'}
          description="Dashboard metrics stay 100% real — once you run Target Lab or Discover, your real evidence coverage and weekly tasks appear here."
          action={
            <PillButton
              journey={profile.journeyMode}
              onClick={() => navigate(profile.journeyMode === 'discover' ? '/discover' : '/target-lab')}
            >
              {profile.journeyMode === 'discover' ? 'Open Discover' : 'Open Target Lab'}
            </PillButton>
          }
        />
      )}

      {/* Split Grid: Upcoming Tasks + Skill Evidence Ledger */}
      <div className="grid lg:grid-cols-2 gap-6">
        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Up Next in Your Roadmap</h3>
            <button
              type="button"
              onClick={() => navigate('/roadmap')}
              className="text-xs font-semibold text-[#1D4E68] hover:underline cursor-pointer"
            >
              View full plan →
            </button>
          </div>
          {openTasks.length > 0 ? (
            <ul className="space-y-2.5">
              {openTasks.slice(0, 4).map((t) => (
                <li key={t.id} className="rounded-xl border border-[#E5DCCD] bg-[#FAF7F2] p-3 text-xs flex items-start justify-between gap-2">
                  <div>
                    <strong className="text-sm text-[#1A1D2E] block">{t.title}</strong>
                    <span className="text-[#4E546C]">{t.whyThisTask}</span>
                  </div>
                  <span className="shrink-0 font-mono-code rounded-full bg-white border border-[#DDD3C3] px-2.5 py-0.5 font-semibold">
                    W{t.weekNumber} · {t.estimatedHours}h
                  </span>
                </li>
              ))}
            </ul>
          ) : activeRoadmap ? (
            <div className="rounded-xl bg-[#E6F6F4] p-4 text-xs text-[#0F766E] flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              All scheduled tasks completed! Re-plan or target a new role.
            </div>
          ) : (
            <p className="text-xs text-[#4E546C]">No active tasks yet — generate your roadmap after analyzing a role.</p>
          )}
        </Card>

        <Card className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-lg font-bold">Skill Evidence Ledger</h3>
            <button
              type="button"
              onClick={() => navigate('/settings')}
              className="text-xs font-semibold text-[#1D4E68] hover:underline cursor-pointer"
            >
              Manage skills →
            </button>
          </div>
          {skills.length > 0 ? (
            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {skills.map((sk) => (
                <div key={sk.id} className="flex items-center justify-between gap-2 rounded-xl border border-[#E5DCCD] bg-[#FAF7F2] px-3 py-2 text-xs">
                  <div>
                    <span className="font-semibold text-[#1A1D2E]">{sk.name}</span>
                    <span className="text-[#666D86] ml-1.5 capitalize">({sk.level})</span>
                  </div>
                  <EvidenceBadge status={sk.evidenceStatus} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-[#4E546C]">
              No skills recorded yet. Add them in Onboarding or Settings, or complete a Role Assessment.
            </p>
          )}
        </Card>
      </div>
    </div>
  );
}
