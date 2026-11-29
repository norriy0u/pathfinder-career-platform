import { describe, expect, it } from 'vitest';
import { getCuratedData } from '../../server/db/dataLoader.js';
import { computeNextDifficulty, gradeAssessmentSubmission, selectAdaptiveSessionItems } from '../../server/domain/assessmentEngine.js';
import { buildDeterministicDiscoverResult, inferSkillsFromHobbies } from '../../server/domain/discoverEngine.js';
import { buildDeterministicJDAnalysis, computeGapAnalysis } from '../../server/domain/gapEngine.js';
import { buildDeterministicRoadmap } from '../../server/domain/roadmapEngine.js';
import type { UserProfile, UserSkill } from '../../shared/types.js';

const mockProfile: UserProfile = {
  id: 'u1',
  email: 'test@example.com',
  fullName: 'Test User',
  journeyMode: 'advance',
  stageLabel: 'UG Year 3',
  location: 'Bengaluru',
  bio: '',
  hobbies: ['CTF write-ups'],
  interests: ['Security'],
  learningPreferences: ['Hands-on'],
  weeklyHours: 8,
  budgetPreference: 'free_only',
  timelineWeeks: 8,
  constraints: '',
  longTermGoal: '',
  onboardingStep: 4,
  onboardingCompleted: true,
  isDemoAccount: false,
  createdAt: '2026-11-29T00:00:00Z',
  updatedAt: '2026-11-29T00:00:00Z',
};

describe('Gap Engine & Deterministic JD Extraction', () => {
  it('extracts requirements from pasted JD and compares user evidence statuses accurately', () => {
    const curated = getCuratedData();
    const role = curated.roles.find((r) => r.id === 'role-grc-specialist')!;
    const jd = buildDeterministicJDAnalysis({
      userId: 'u1',
      targetGoalId: 'g1',
      roleTitle: 'Junior GRC Analyst',
      companyName: 'FinSafe Cloud',
      rawJdText:
        'Required: Strong foundation in Risk Assessment, Security Controls, and SQL. Preferred: Python automation.',
      matchedRole: role,
    });

    expect(jd.requirements.length).toBeGreaterThanOrEqual(4);
    const sqlReq = jd.requirements.find((r) => r.normalizedName === 'sql');
    const pyReq = jd.requirements.find((r) => r.normalizedName === 'python');
    expect(sqlReq?.importance).toBe('essential');
    expect(pyReq?.importance).toBe('desirable');

    const userSkills: UserSkill[] = [
      {
        id: 's1',
        userId: 'u1',
        name: 'SQL',
        normalizedName: 'sql',
        category: 'technical',
        level: 'intermediate',
        evidenceStatus: 'project_supported',
        source: 'Portfolio',
        confidence: 0.85,
        createdAt: '2026-11-29T00:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
      },
      {
        id: 's2',
        userId: 'u1',
        name: 'Risk Assessment',
        normalizedName: 'risk assessment',
        category: 'domain',
        level: 'beginner',
        evidenceStatus: 'inferred',
        source: 'Hobby inference',
        confidence: 0.35,
        createdAt: '2026-11-29T00:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
      },
    ];

    const gap = computeGapAnalysis({
      userId: 'u1',
      targetGoalId: 'g1',
      jdAnalysis: jd,
      userSkills,
    });

    const sqlCmp = gap.comparisons.find((c) => c.requirement.normalizedName === 'sql');
    const riskCmp = gap.comparisons.find((c) => c.requirement.normalizedName === 'risk assessment');
    expect(sqlCmp?.status).toBe('strong');
    expect(riskCmp?.status).toBe('partial');
    expect(gap.missingEvidence.some((m) => m.includes('inferred'))).toBe(true);
    expect(gap.coverageSummary.verifiedEvidenceCount).toBe(1);
    expect(gap.coverageSummary.formulaNote).toContain('Strong');
  });
});

describe('Adaptive Assessment Rule & Evidence Upgrade', () => {
  it('steps difficulty up after 2 consecutive correct answers and down on 1 miss', () => {
    const s1 = computeNextDifficulty({ currentDifficulty: 'beginner', consecutiveCorrect: 0, isCorrect: true });
    expect(s1).toEqual({ nextDifficulty: 'beginner', nextConsecutiveCorrect: 1 });

    const s2 = computeNextDifficulty({ currentDifficulty: 'beginner', consecutiveCorrect: 1, isCorrect: true });
    expect(s2).toEqual({ nextDifficulty: 'intermediate', nextConsecutiveCorrect: 0 });

    const s3 = computeNextDifficulty({ currentDifficulty: 'intermediate', consecutiveCorrect: 1, isCorrect: false });
    expect(s3).toEqual({ nextDifficulty: 'beginner', nextConsecutiveCorrect: 0 });
  });

  it('grades submissions and produces assessed skill updates with honest caveat', () => {
    const curated = getCuratedData();
    const role = curated.roles.find((r) => r.id === 'role-fullstack-swe')!;
    const items = selectAdaptiveSessionItems({ role, bank: curated.assessmentItems, maxItems: 3 });

    const { attempt, skillUpdates } = gradeAssessmentSubmission({
      userId: 'u1',
      role,
      items,
      submissions: items.map((it) => ({
        itemId: it.id,
        answer: String(it.correctOptionIndex ?? 0),
        confidenceRating: 4,
      })),
      userSkills: [],
    });

    expect(attempt.answers.length).toBe(items.length);
    expect(attempt.evidenceQualityNote).toContain('does NOT prove professional competence');
    expect(skillUpdates.length).toBeGreaterThan(0);
  });
});

describe('Roadmap Scheduler & Re-planner', () => {
  it('skips demonstrated skills, enforces hour budget, and preserves completed tasks on replan', () => {
    const curated = getCuratedData();
    const role = curated.roles.find((r) => r.id === 'role-backend-swe')!;
    const jd = buildDeterministicJDAnalysis({
      userId: 'u1',
      targetGoalId: 'g1',
      roleTitle: role.title,
      matchedRole: role,
    });
    const userSkills: UserSkill[] = [
      {
        id: 's1',
        userId: 'u1',
        name: 'SQL',
        normalizedName: 'sql',
        category: 'technical',
        level: 'intermediate',
        evidenceStatus: 'demonstrated',
        source: 'Portfolio project',
        confidence: 0.9,
        createdAt: '2026-11-29T00:00:00Z',
        updatedAt: '2026-11-29T00:00:00Z',
      },
    ];
    const gap = computeGapAnalysis({ userId: 'u1', targetGoalId: 'g1', jdAnalysis: jd, userSkills });

    const initial = buildDeterministicRoadmap({
      userId: 'u1',
      targetGoalId: 'g1',
      roleTitle: role.title,
      profile: { ...mockProfile, weeklyHours: 10, timelineWeeks: 8 },
      gapAnalysis: gap,
      userSkills,
      matchedRole: role,
      resources: curated.resources,
    });

    expect(initial.skippedDemonstratedSkills).toContain('SQL');
    expect(initial.totalPlannedHours).toBeLessThanOrEqual(80);

    // Mark first task done, then replan at 5h/week
    const firstTask = initial.stages[0].tasks[0];
    firstTask.status = 'done';

    const replanned = buildDeterministicRoadmap({
      userId: 'u1',
      targetGoalId: 'g1',
      roleTitle: role.title,
      profile: { ...mockProfile, weeklyHours: 5, timelineWeeks: 10 },
      gapAnalysis: gap,
      userSkills,
      matchedRole: role,
      resources: curated.resources,
      existingRoadmap: initial,
      replanReason: 'Exam month started',
    });

    expect(replanned.lastDiffSummary).toContain('10h → 5h');
    expect(replanned.lastDiffSummary).toContain('Preserved 1 completed task');
    expect(replanned.totalPlannedHours).toBeLessThanOrEqual(50);
    const preserved = replanned.stages.flatMap((s) => s.tasks).find((t) => t.title === firstTask.title);
    expect(preserved?.status).toBe('done');
  });
});

describe('Discover Engine & Hobby Inferred Skills', () => {
  it('never marks hobby-derived skills as verified and explains preference revisions', () => {
    const curated = getCuratedData();
    const input = {
      likedSubjects: ['Biology', 'Statistics'],
      dislikedSubjects: ['Accounting'],
      interests: ['Public health'],
      hobbies: ['Organizing community health camps', 'Logic puzzles'],
      naturalActivities: ['Explaining concepts clearly'],
      strengths: ['Analytical reasoning'],
      struggles: ['Ambiguity'],
      workEnvironment: 'balanced' as const,
      workStyles: ['research', 'analytical'],
      mobility: 'remote_or_global' as const,
      educationConstraint: 'UG Year 1',
      financialConstraint: 'Free only',
      salaryExpectation: 'Stable',
      longTermGoals: 'Health data impact',
      learningStyle: 'Experiments',
    };

    const inferred = inferSkillsFromHobbies(input);
    expect(inferred.length).toBeGreaterThan(0);
    expect(inferred.every((i) => i.status === 'pending')).toBe(true);

    const first = buildDeterministicDiscoverResult({ userId: 'u1', input, roles: curated.roles });
    const revised = buildDeterministicDiscoverResult({
      userId: 'u1',
      input: { ...input, likedSubjects: ['Circuits', 'C Programming'], hobbies: ['Arduino robotics'] },
      roles: curated.roles,
      previousResult: first,
    });
    expect(revised.revisionNote).toBeTruthy();
  });
});
