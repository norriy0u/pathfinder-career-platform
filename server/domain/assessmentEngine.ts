import type {
  AssessmentAttempt,
  AssessmentItem,
  CuratedRole,
  ProvenanceInfo,
  SkillLevel,
  UserSkill,
} from '../../shared/types.js';
import { normalizeSkillName } from './gapEngine.js';

const LEVELS: SkillLevel[] = ['beginner', 'intermediate', 'advanced'];

/**
 * Documented deterministic adaptive difficulty rule:
 * - Start at 'beginner' unless the user holds verified intermediate/advanced evidence on target skills.
 * - 2 consecutive correct answers at the current level step UP by 1 level (up to 'advanced').
 * - 1 incorrect answer at 'intermediate' or 'advanced' steps DOWN by 1 level.
 * - Confidence calibration is noted alongside accuracy (never presented as full competence).
 */
export function computeNextDifficulty(params: {
  currentDifficulty: SkillLevel;
  consecutiveCorrect: number;
  isCorrect: boolean;
}): { nextDifficulty: SkillLevel; nextConsecutiveCorrect: number } {
  const idx = LEVELS.indexOf(params.currentDifficulty);
  if (params.isCorrect) {
    const streak = params.consecutiveCorrect + 1;
    if (streak >= 2 && idx < LEVELS.length - 1) {
      return { nextDifficulty: LEVELS[idx + 1], nextConsecutiveCorrect: 0 };
    }
    return { nextDifficulty: params.currentDifficulty, nextConsecutiveCorrect: streak };
  }
  const downIdx = Math.max(0, idx - 1);
  return { nextDifficulty: LEVELS[downIdx], nextConsecutiveCorrect: 0 };
}

export function determineInitialDifficulty(
  targetSkills: string[],
  userSkills: UserSkill[],
): SkillLevel {
  const norms = new Set(targetSkills.map(normalizeSkillName));
  const hasVerifiedIntermediate = userSkills.some(
    (s) =>
      norms.has(normalizeSkillName(s.name)) &&
      (s.evidenceStatus === 'assessed' ||
        s.evidenceStatus === 'demonstrated' ||
        s.evidenceStatus === 'project_supported') &&
      (s.level === 'intermediate' || s.level === 'advanced'),
  );
  return hasVerifiedIntermediate ? 'intermediate' : 'beginner';
}

export function selectAdaptiveSessionItems(params: {
  role: CuratedRole;
  bank: AssessmentItem[];
  maxItems?: number;
}): AssessmentItem[] {
  const maxItems = params.maxItems ?? 5;
  const roleSkillNorms = new Set(params.role.requiredSkills.map((s) => normalizeSkillName(s.skillName)));

  const matched = params.bank.filter(
    (item) =>
      item.roleSlug === params.role.slug ||
      roleSkillNorms.has(normalizeSkillName(item.skillName)),
  );

  const pool = matched.length >= 3 ? matched : [...matched, ...params.bank.filter((b) => !matched.includes(b))];
  // Sort so beginner/intermediate/advanced variety exists
  const byDiff: Record<SkillLevel, AssessmentItem[]> = {
    beginner: pool.filter((i) => i.difficulty === 'beginner'),
    intermediate: pool.filter((i) => i.difficulty === 'intermediate'),
    advanced: pool.filter((i) => i.difficulty === 'advanced'),
  };

  const selected: AssessmentItem[] = [];
  const usedIds = new Set<string>();
  const pushFrom = (arr: AssessmentItem[]) => {
    for (const item of arr) {
      if (!usedIds.has(item.id) && selected.length < maxItems) {
        usedIds.add(item.id);
        selected.push(item);
      }
    }
  };

  pushFrom(byDiff.beginner.slice(0, 2));
  pushFrom(byDiff.intermediate.slice(0, 2));
  pushFrom(byDiff.advanced.slice(0, 2));
  pushFrom(pool);

  return selected.slice(0, maxItems);
}

export function gradeAssessmentSubmission(params: {
  userId: string;
  role: CuratedRole;
  items: AssessmentItem[];
  submissions: { itemId: string; answer: string; confidenceRating: number }[];
  userSkills: UserSkill[];
}): {
  attempt: AssessmentAttempt;
  skillUpdates: { skillName: string; level: SkillLevel; confidence: number; summary: string }[];
} {
  const initialDifficulty = determineInitialDifficulty(
    params.role.requiredSkills.map((s) => s.skillName),
    params.userSkills,
  );

  let currentDifficulty: SkillLevel = initialDifficulty;
  let consecutiveCorrect = 0;
  const difficultyHistory: SkillLevel[] = [initialDifficulty];
  const itemMap = new Map(params.items.map((i) => [i.id, i]));

  const strengthsSet = new Set<string>();
  const improveSet = new Set<string>();
  const assessedSkillMap = new Map<string, { correct: number; total: number; highestLevel: SkillLevel }>();

  const gradedAnswers: AssessmentAttempt['answers'] = [];

  for (const sub of params.submissions) {
    const item = itemMap.get(sub.itemId);
    if (!item) continue;

    let isCorrect = false;
    if (item.itemType === 'short_case' && item.rubricKeywords && item.rubricKeywords.length > 0) {
      const lower = sub.answer.toLowerCase();
      const hits = item.rubricKeywords.filter((kw) => lower.includes(kw.toLowerCase())).length;
      isCorrect = sub.answer.trim().length >= 30 && hits >= Math.min(2, item.rubricKeywords.length);
    } else if (typeof item.correctOptionIndex === 'number') {
      isCorrect = Number(sub.answer) === item.correctOptionIndex;
    }

    const diffStep = computeNextDifficulty({
      currentDifficulty,
      consecutiveCorrect,
      isCorrect,
    });

    const provenance: ProvenanceInfo = {
      label: 'Rule-based (no AI)',
      source: item.source,
      retrievedAt: item.lastVerified,
    };

    const calibrationNote =
      !isCorrect && sub.confidenceRating >= 4
        ? ' Note: high self-confidence despite missed check — review this concept carefully.'
        : '';

    gradedAnswers.push({
      itemId: item.id,
      skillName: item.skillName,
      difficulty: currentDifficulty,
      userAnswer: sub.answer,
      confidenceRating: Math.min(5, Math.max(1, sub.confidenceRating || 3)),
      isCorrect,
      feedback: `${isCorrect ? 'Correct.' : 'Needs review.'} ${item.explanation}${calibrationNote}`,
      provenance,
    });

    const stat = assessedSkillMap.get(item.skillName) || {
      correct: 0,
      total: 0,
      highestLevel: 'beginner' as SkillLevel,
    };
    stat.total += 1;
    if (isCorrect) {
      stat.correct += 1;
      if (LEVELS.indexOf(item.difficulty) > LEVELS.indexOf(stat.highestLevel)) {
        stat.highestLevel = item.difficulty;
      }
      strengthsSet.add(`${item.skillName} (${item.difficulty})`);
    } else {
      improveSet.add(`${item.skillName} (${item.difficulty})`);
    }
    assessedSkillMap.set(item.skillName, stat);

    currentDifficulty = diffStep.nextDifficulty;
    consecutiveCorrect = diffStep.nextConsecutiveCorrect;
    difficultyHistory.push(currentDifficulty);
  }

  const assessedNamesNorm = new Set(Array.from(assessedSkillMap.keys()).map(normalizeSkillName));
  const notYetAssessed = params.role.requiredSkills
    .filter((rs) => !assessedNamesNorm.has(normalizeSkillName(rs.skillName)))
    .map((rs) => rs.skillName);

  const skillUpdates: { skillName: string; level: SkillLevel; confidence: number; summary: string }[] = [];
  for (const [skillName, stat] of assessedSkillMap.entries()) {
    const ratio = stat.correct / Math.max(1, stat.total);
    const level: SkillLevel = ratio >= 0.75 ? stat.highestLevel : 'beginner';
    const confidence = Number((0.45 + ratio * 0.4).toFixed(2));
    skillUpdates.push({
      skillName,
      level,
      confidence,
      summary: `Role-linked assessment (${stat.correct}/${stat.total} checked, adaptive rule step)`,
    });
  }

  const correctTotal = gradedAnswers.filter((a) => a.isCorrect).length;

  const attempt: AssessmentAttempt = {
    id: crypto.randomUUID(),
    userId: params.userId,
    roleId: params.role.id,
    roleTitle: params.role.title,
    skillTargets: Array.from(assessedSkillMap.keys()),
    initialDifficulty,
    finalDifficulty: currentDifficulty,
    difficultyHistory,
    answers: gradedAnswers,
    strengths: Array.from(strengthsSet),
    improvementAreas: Array.from(improveSet),
    notYetAssessed,
    evidenceQualityNote: `Scored ${correctTotal}/${gradedAnswers.length} across adaptive levels (${initialDifficulty} → ${currentDifficulty}). Important: a short diagnostic quiz verifies conceptual checkpoints only and does NOT prove professional competence; pair with project or practical evidence.`,
    nextRecommendedExercise:
      improveSet.size > 0
        ? `Review ${Array.from(improveSet)[0]} via curated docs and complete a small practical deliverable.`
        : notYetAssessed.length > 0
          ? `Next up: assess unverified skill "${notYetAssessed[0]}" or build a portfolio project.`
          : 'Great foundational checkpoint — reinforce with a Target Lab project deliverable.',
    completedAt: new Date().toISOString(),
  };

  return { attempt, skillUpdates };
}
