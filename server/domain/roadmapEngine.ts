import crypto from 'node:crypto';
import type {
  CuratedRole,
  FreeResource,
  GapAnalysis,
  RoadmapPlan,
  RoadmapStage,
  RoadmapTask,
  UserProfile,
  UserSkill,
} from '../../shared/types.js';
import { normalizeSkillName } from './gapEngine.js';

export function buildDeterministicRoadmap(params: {
  userId: string;
  targetGoalId: string;
  roleTitle: string;
  profile: UserProfile;
  gapAnalysis: GapAnalysis;
  userSkills: UserSkill[];
  matchedRole?: CuratedRole;
  resources: FreeResource[];
  existingRoadmap?: RoadmapPlan;
  replanReason?: string;
}): RoadmapPlan {
  const weeklyHours = Math.max(2, Math.min(60, params.profile.weeklyHours || 8));
  const timelineWeeks = Math.max(2, Math.min(52, params.profile.timelineWeeks || 12));
  const totalBudgetHours = weeklyHours * timelineWeeks;

  // Identify skills already demonstrated or project_supported (skip learning tasks for these!)
  const demonstratedNorms = new Set(
    params.userSkills
      .filter((s) => s.evidenceStatus === 'demonstrated' || s.evidenceStatus === 'project_supported')
      .map((s) => normalizeSkillName(s.name)),
  );

  const skippedDemonstratedSkills: string[] = [];
  const gapComparisons = params.gapAnalysis.comparisons.filter((c) => {
    const norm = normalizeSkillName(c.requirement.skillName);
    if (demonstratedNorms.has(norm) && c.status === 'strong') {
      skippedDemonstratedSkills.push(c.requirement.skillName);
      return false;
    }
    return c.status !== 'strong';
  });

  // Preserve completed tasks from existing roadmap if replanning for the same goal
  const completedByTitle = new Map<string, RoadmapTask>();
  if (params.existingRoadmap && params.existingRoadmap.targetGoalId === params.targetGoalId) {
    for (const st of params.existingRoadmap.stages) {
      for (const t of st.tasks) {
        if (t.status === 'done') {
          completedByTitle.set(t.title.toLowerCase(), t);
        }
      }
    }
  }

  const prereqMap = new Map<string, string[]>();
  if (params.matchedRole) {
    for (const rs of params.matchedRole.requiredSkills) {
      prereqMap.set(rs.normalizedName, rs.prerequisites);
    }
  }

  // Sort essential gaps first, then topological prerequisite preference (fewer prerequisites first)
  const sortedGaps = [...gapComparisons].sort((a, b) => {
    const impScore = (x: typeof a) => (x.requirement.importance === 'essential' ? 0 : 1);
    const impDiff = impScore(a) - impScore(b);
    if (impDiff !== 0) return impDiff;
    const preA = prereqMap.get(normalizeSkillName(a.requirement.skillName))?.length || 0;
    const preB = prereqMap.get(normalizeSkillName(b.requirement.skillName))?.length || 0;
    return preA - preB;
  });

  const findFreeResource = (skillName: string): FreeResource | undefined => {
    const norm = normalizeSkillName(skillName);
    return params.resources.find((r) =>
      r.skillTags.some((tag) => normalizeSkillName(tag) === norm || norm.includes(normalizeSkillName(tag))),
    );
  };

  const stage1Id = crypto.randomUUID();
  const stage2Id = crypto.randomUUID();
  const stage3Id = crypto.randomUUID();
  const stage4Id = crypto.randomUUID();

  const candidateTasks: RoadmapTask[] = [];

  // Stage 1: Foundation & Verification (verify self-reported/inferred/unassessed + essential foundations)
  const partialOrUnassessed = sortedGaps.filter(
    (g) => g.status === 'unassessed' || g.status === 'partial',
  );
  for (const item of partialOrUnassessed.slice(0, 3)) {
    const title = `Verify & calibrate ${item.requirement.skillName}`;
    const prev = completedByTitle.get(title.toLowerCase());
    const res = findFreeResource(item.requirement.skillName);
    candidateTasks.push({
      id: prev?.id || crypto.randomUUID(),
      stageId: stage1Id,
      title,
      description: `Close missing evidence for ${item.requirement.skillName}: review core concepts and run an adaptive diagnostic check.`,
      whyThisTask: item.missingEvidenceNote,
      skillName: item.requirement.skillName,
      estimatedHours: 3,
      weekNumber: 1,
      dependencies: [],
      taskType: 'assessment',
      resourceTitle: res ? `${res.title} (Free)` : `Search suggestion: "${item.requirement.skillName} official documentation"`,
      resourceUrl: res?.url,
      isSearchSuggestion: !res,
      completionCriteria: `Skill status upgraded from ${item.userSkill?.evidenceStatus || 'unassessed'} to assessed with documented notes.`,
      status: prev?.status || 'todo',
      provenance: { label: 'Rule-based (no AI)', source: 'PATHFINDER dependency scheduler' },
    });
  }

  // Stage 2: Core Skill Gap Sprints (prioritize essential gaps)
  const coreGaps = sortedGaps.filter((g) => g.status === 'gap').slice(0, 5);
  for (const item of coreGaps) {
    const norm = normalizeSkillName(item.requirement.skillName);
    const prereqs = prereqMap.get(norm) || [];
    const res = findFreeResource(item.requirement.skillName);
    const title = `Build fluency in ${item.requirement.skillName}`;
    const prev = completedByTitle.get(title.toLowerCase());
    candidateTasks.push({
      id: prev?.id || crypto.randomUUID(),
      stageId: stage2Id,
      title,
      description: `Study free primary documentation and complete 2 hands-on drills targeting ${item.requirement.targetLevel}-level ${item.requirement.skillName}.`,
      whyThisTask: `Marked ${item.requirement.importance} in ${params.roleTitle} requirements (${item.requirement.sourceQuote.slice(0, 90)}).`,
      skillName: item.requirement.skillName,
      estimatedHours: item.requirement.importance === 'essential' ? 6 : 4,
      weekNumber: 2,
      dependencies: prereqs,
      taskType: 'learn',
      resourceTitle: res ? `${res.title} (Free)` : `Search suggestion: "${item.requirement.skillName} free tutorial"`,
      resourceUrl: res?.url,
      isSearchSuggestion: !res,
      completionCriteria: `Complete practical exercise and record verifiable notes or mini-repo commit.`,
      status: prev?.status || 'todo',
      provenance: { label: 'Rule-based (no AI)', source: 'PATHFINDER free-first curriculum' },
    });
  }

  // Stage 3: Applied Role-Targeted Project & Portfolio Proof
  const topGapSkill = sortedGaps[0]?.requirement.skillName || params.roleTitle;
  const projTitle = `Ship role-targeted ${params.roleTitle} capstone deliverable`;
  const prevProj = completedByTitle.get(projTitle.toLowerCase());
  candidateTasks.push({
    id: prevProj?.id || crypto.randomUUID(),
    stageId: stage3Id,
    title: projTitle,
    description: `Execute the top recommended Target Lab project covering ${sortedGaps.slice(0, 3).map((g) => g.requirement.skillName).join(', ') || params.roleTitle} and publish an honest Portfolio entry.`,
    whyThisTask: 'Practical project artifacts upgrade unverified skills to project_supported evidence without paying for certificates.',
    skillName: topGapSkill,
    estimatedHours: Math.min(14, Math.max(6, Math.round(weeklyHours * 1.2))),
    weekNumber: 3,
    dependencies: sortedGaps.slice(0, 2).map((g) => g.requirement.skillName),
    taskType: 'project',
    resourceTitle: 'PATHFINDER Portfolio Builder & Research Briefs',
    isSearchSuggestion: false,
    completionCriteria: 'Working repo/artifact + honest portfolio write-up listing exact contribution and test validation.',
    status: prevProj?.status || 'todo',
    provenance: { label: 'Rule-based (no AI)', source: 'PATHFINDER project-evidence rule' },
  });

  // Stage 4: Mock Interview & Opportunity Execution
  const intTitle = `Run JD-linked practice interview & application review`;
  const prevInt = completedByTitle.get(intTitle.toLowerCase());
  candidateTasks.push({
    id: prevInt?.id || crypto.randomUUID(),
    stageId: stage4Id,
    title: intTitle,
    description: `Practice technical and behavioral prompts tied directly to ${params.roleTitle} requirements, then match portfolio bullets to open roles.`,
    whyThisTask: 'Connects project evidence to concise interview explanations before submitting real applications.',
    skillName: 'Stakeholder Communication',
    estimatedHours: 4,
    weekNumber: 4,
    dependencies: [topGapSkill],
    taskType: 'interview',
    resourceTitle: 'PATHFINDER Interview Prep',
    isSearchSuggestion: false,
    completionCriteria: 'Completed at least 3 mock answers with structured self-review and saved target listings.',
    status: prevInt?.status || 'todo',
    provenance: { label: 'Rule-based (no AI)', source: 'PATHFINDER execution stage' },
  });

  // Fit tasks strictly into weeklyHours * timelineWeeks budget by trimming lowest-priority desirable tasks if over budget
  let runningHours = candidateTasks.reduce((acc, t) => acc + t.estimatedHours, 0);
  while (runningHours > totalBudgetHours && candidateTasks.length > 3) {
    // Drop the last 'learn' task before dropping capstone/interview
    const dropIdx = [...candidateTasks].reverse().findIndex((t) => t.taskType === 'learn');
    if (dropIdx >= 0) {
      const actualIdx = candidateTasks.length - 1 - dropIdx;
      runningHours -= candidateTasks[actualIdx].estimatedHours;
      candidateTasks.splice(actualIdx, 1);
    } else {
      break;
    }
  }

  // Assign realistic week numbers respecting weeklyHours capacity
  let currentWeek = 1;
  let hoursUsedThisWeek = 0;
  for (const task of candidateTasks) {
    if (hoursUsedThisWeek > 0 && hoursUsedThisWeek + task.estimatedHours > weeklyHours) {
      currentWeek = Math.min(timelineWeeks, currentWeek + 1);
      hoursUsedThisWeek = 0;
    }
    task.weekNumber = currentWeek;
    hoursUsedThisWeek += task.estimatedHours;
  }

  const stages: RoadmapStage[] = [
    {
      id: stage1Id,
      title: 'Stage 1 · Evidence Calibration',
      milestone: 'Verify unassessed and self-reported skills so your baseline is factual.',
      orderIndex: 1,
      tasks: candidateTasks.filter((t) => t.stageId === stage1Id),
    },
    {
      id: stage2Id,
      title: 'Stage 2 · Core Skill Sprints',
      milestone: 'Close essential requirement gaps using free primary docs and exercises.',
      orderIndex: 2,
      tasks: candidateTasks.filter((t) => t.stageId === stage2Id),
    },
    {
      id: stage3Id,
      title: 'Stage 3 · Role-Targeted Project Proof',
      milestone: 'Ship a role-aligned deliverable upgrading skills to project_supported.',
      orderIndex: 3,
      tasks: candidateTasks.filter((t) => t.stageId === stage3Id),
    },
    {
      id: stage4Id,
      title: 'Stage 4 · Interview & Opportunity Push',
      milestone: 'Articulate your evidence clearly in mock interviews and targeted applications.',
      orderIndex: 4,
      tasks: candidateTasks.filter((t) => t.stageId === stage4Id),
    },
  ].filter((st) => st.tasks.length > 0);

  let diffSummary: string | undefined;
  if (params.existingRoadmap) {
    const oldHours = params.existingRoadmap.weeklyHours;
    const oldWeeks = params.existingRoadmap.timelineWeeks;
    const preservedDone = candidateTasks.filter((t) => t.status === 'done').length;
    const parts: string[] = [];
    if (oldHours !== weeklyHours) parts.push(`Weekly hours adjusted ${oldHours}h → ${weeklyHours}h`);
    if (oldWeeks !== timelineWeeks) parts.push(`Timeline updated ${oldWeeks}w → ${timelineWeeks}w`);
    if (params.existingRoadmap.roleTitle !== params.roleTitle) {
      parts.push(`Target shifted from "${params.existingRoadmap.roleTitle}" to "${params.roleTitle}"`);
    }
    if (params.replanReason) parts.push(params.replanReason);
    parts.push(`Preserved ${preservedDone} completed task${preservedDone === 1 ? '' : 's'}; rescheduled ${candidateTasks.length} tasks across ${currentWeek} active week(s).`);
    diffSummary = parts.join(' · ');
  }

  const totalPlannedHours = candidateTasks.reduce((sum, t) => sum + t.estimatedHours, 0);

  return {
    id: params.existingRoadmap?.id || crypto.randomUUID(),
    userId: params.userId,
    targetGoalId: params.targetGoalId,
    roleTitle: params.roleTitle,
    weeklyHours,
    timelineWeeks,
    totalPlannedHours,
    skippedDemonstratedSkills,
    stages,
    lastDiffSummary: diffSummary,
    provenance: {
      label: 'Rule-based (no AI)',
      source: 'PATHFINDER deterministic dependency & hour-budget scheduler',
      retrievedAt: new Date().toISOString(),
    },
    updatedAt: new Date().toISOString(),
  };
}
