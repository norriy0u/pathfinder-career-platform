import crypto from 'node:crypto';
import type {
  CuratedRole,
  DiscoverExplorationInput,
  DiscoverExplorationResult,
  DiscoverRoleRecommendation,
  InferredSkillCandidate,
} from '../../shared/types.js';

const HOBBY_TO_INFERRED_SKILLS: {
  pattern: RegExp;
  skillName: string;
  category: InferredSkillCandidate['suggestedCategory'];
  rationale: string;
}[] = [
  {
    pattern: /ctf|security|privacy|audit|cyber/i,
    skillName: 'Security Controls',
    category: 'technical',
    rationale: 'Suggests familiarity with defensive checks and security thinking; requires assessment to verify.',
  },
  {
    pattern: /newsletter|writing|blog|debate|journal|explain/i,
    skillName: 'Stakeholder Communication',
    category: 'non_technical',
    rationale: 'Editing or writing clearly indicates structured explanation habits.',
  },
  {
    pattern: /puzzle|logic|chess|math|sudoku|olympiad/i,
    skillName: 'Statistics',
    category: 'domain',
    rationale: 'Analytical puzzle-solving aligns well with structured quantitative reasoning.',
  },
  {
    pattern: /robot|arduino|circuit|solder|iot|hardware|sensor/i,
    skillName: 'Microcontrollers',
    category: 'technical',
    rationale: 'Hands-on electronics tinkering suggests practical hardware curiosity.',
  },
  {
    pattern: /design|sketch|poster|ui|figma|photo|art/i,
    skillName: 'UI Systems',
    category: 'technical',
    rationale: 'Visual layout habits transfer well into interface design once paired with usability rules.',
  },
  {
    pattern: /health|biology|clinic|volunteer|camp|medicine/i,
    skillName: 'Health Informatics',
    category: 'domain',
    rationale: 'Community health or biology interest connects naturally to healthcare data & quality roles.',
  },
  {
    pattern: /budget|stock|commerce|accounting|club treasurer|finance/i,
    skillName: 'Financial Statements',
    category: 'domain',
    rationale: 'Managing budgets or tracking club finances points toward financial analysis fluency.',
  },
  {
    pattern: /organize|event|coord|lead|club/i,
    skillName: 'Business KPIs',
    category: 'domain',
    rationale: 'Coordinating events/teams builds practical scheduling and operational tracking instincts.',
  },
  {
    pattern: /code|python|web|app|script|game/i,
    skillName: 'Python',
    category: 'technical',
    rationale: 'Personal coding or scripting projects show hands-on problem solving.',
  },
];

export function inferSkillsFromHobbies(input: DiscoverExplorationInput): InferredSkillCandidate[] {
  const combinedItems = [
    ...input.hobbies.map((h) => ({ text: h, source: `Hobby: "${h}"` })),
    ...input.naturalActivities.map((a) => ({ text: a, source: `Activity: "${a}"` })),
    ...input.strengths.map((s) => ({ text: s, source: `Strength: "${s}"` })),
  ];

  const found = new Map<string, InferredSkillCandidate>();
  for (const item of combinedItems) {
    for (const rule of HOBBY_TO_INFERRED_SKILLS) {
      if (rule.pattern.test(item.text) && !found.has(rule.skillName)) {
        found.set(rule.skillName, {
          skillName: rule.skillName,
          derivedFromHobbyOrActivity: item.source,
          rationale: rule.rationale,
          suggestedCategory: rule.category,
          status: 'pending',
        });
      }
    }
  }

  return Array.from(found.values()).slice(0, 6);
}

export function buildDeterministicDiscoverResult(params: {
  userId: string;
  input: DiscoverExplorationInput;
  roles: CuratedRole[];
  previousResult?: DiscoverExplorationResult;
}): DiscoverExplorationResult {
  const signalText = [
    ...params.input.likedSubjects,
    ...params.input.interests,
    ...params.input.hobbies,
    ...params.input.naturalActivities,
    ...params.input.strengths,
    ...params.input.workStyles,
    params.input.longTermGoals,
  ]
    .join(' ')
    .toLowerCase();

  const dislikedText = [
    ...params.input.dislikedSubjects,
    ...params.input.struggles,
  ]
    .join(' ')
    .toLowerCase();

  const scoredRoles = params.roles.map((role) => {
    let score = role.coverageDepth === 'deep' ? 2 : 1;
    const supportingInputs: string[] = [];

    const textBlob = `${role.title} ${role.family} ${role.domain} ${role.summary} ${role.requiredSkills.map((s) => s.skillName).join(' ')}`.toLowerCase();

    for (const token of [...params.input.likedSubjects, ...params.input.interests, ...params.input.hobbies, ...params.input.strengths]) {
      const clean = token.trim().toLowerCase();
      if (clean.length >= 3 && (textBlob.includes(clean) || clean.split(/\s+/).some((w) => w.length > 3 && textBlob.includes(w)))) {
        score += 4;
        supportingInputs.push(`Matches your stated interest/subject: "${token}"`);
      }
    }

    if (/health|clinic|bio|med/i.test(signalText) && role.domain === 'Healthcare Technology') {
      score += 6;
      supportingInputs.push('Matches your interest in health/biology & human impact');
    }
    if (/visual|design|ui|art|creative|explain/i.test(signalText) && role.domain === 'Product & Design') {
      score += 6;
      supportingInputs.push('Aligns with your creative & visual communication preference');
    }
    if (/puzzle|data|math|stat|research|analy/i.test(signalText) && (role.domain === 'Data & AI' || role.domain === 'Science & Research')) {
      score += 5;
      supportingInputs.push('Aligns with analytical/quantitative problem solving');
    }
    if (/security|privacy|audit|law|policy|risk/i.test(signalText) && role.domain === 'Cybersecurity & GRC') {
      score += 5;
      supportingInputs.push('Matches security, audit, or governance curiosity');
    }
    if (/hardware|circuit|physics|iot|robot/i.test(signalText) && role.domain === 'Embedded & Electronics') {
      score += 5;
      supportingInputs.push('Matches hands-on electronics & systems interest');
    }
    if (/finance|commerce|business|manage|ops/i.test(signalText) && (role.domain === 'Commerce & Finance' || role.domain === 'Business & Management')) {
      score += 5;
      supportingInputs.push('Matches business, commerce, or organizational preference');
    }
    if (/code|software|web|build|app/i.test(signalText) && role.domain === 'Software & Systems') {
      score += 5;
      supportingInputs.push('Matches building software products');
    }

    if (params.input.workEnvironment === 'people_focused' && (role.domain === 'Product & Design' || role.domain === 'Business & Management' || role.slug.includes('grc'))) {
      score += 3;
      supportingInputs.push('Fits people-collaborative work style');
    } else if (params.input.workEnvironment === 'independent' && (role.domain === 'Software & Systems' || role.domain === 'Embedded & Electronics' || role.domain === 'Science & Research')) {
      score += 2;
      supportingInputs.push('Offers strong independent deep-work blocks');
    }

    for (const dis of [...params.input.dislikedSubjects, ...params.input.struggles]) {
      const clean = dis.trim().toLowerCase();
      if (clean.length >= 3 && textBlob.includes(clean)) {
        score -= 4;
      }
    }
    if (/math|coding|programming/i.test(dislikedText) && (role.slug.includes('ml') || role.slug.includes('embedded'))) {
      score -= 3;
    }

    const uniqueSupports = Array.from(new Set(supportingInputs));
    if (uniqueSupports.length === 0) {
      uniqueSupports.push(`Breadth exploration match for ${params.input.workEnvironment.replace('_', ' ')} environment`);
    }

    return { role, score, supportingInputs: uniqueSupports };
  });

  scoredRoles.sort((a, b) => b.score - a.score);
  const topRoles = scoredRoles.slice(0, 4);

  const familyMap = new Map<string, { name: string; whyFits: string; matchingSignals: string[] }>();
  for (const item of topRoles) {
    if (!familyMap.has(item.role.family)) {
      familyMap.set(item.role.family, {
        name: item.role.family,
        whyFits: `${item.role.domain} roles combine ${params.input.workStyles.slice(0, 2).join(', ') || 'structured'} work with ${params.input.workEnvironment.replace('_', ' ')} collaboration.`,
        matchingSignals: item.supportingInputs.slice(0, 3),
      });
    }
  }

  const recommendations: DiscoverRoleRecommendation[] = topRoles.map(({ role, supportingInputs }) => ({
    roleId: role.id,
    roleTitle: role.title,
    family: role.family,
    domain: role.domain,
    coverageDepth: role.coverageDepth,
    whyItMayFit: `${role.summary} ${role.coverageDepth === 'light' ? '(Note: lighter PATHFINDER coverage domain — explore further with Target Lab.)' : ''}`,
    supportingUserInputs: supportingInputs.slice(0, 4),
    whatRemainsUncertain: [
      `Whether you enjoy the daily reality of ${role.dayToDay[0]?.toLowerCase() || 'this role'} — test it with a 1–2h experiment below.`,
      params.input.financialConstraint
        ? `How your constraint ("${params.input.financialConstraint}") maps to local degree/training options.`
        : 'Long-term day-to-day work pace vs preferred salary trade-offs.',
    ],
    educationPathway: role.educationPathways,
    typicalSkills: role.requiredSkills.map((s) => s.skillName),
    dayToDay: role.dayToDay,
    tradeOffs: role.tradeOffs,
    tryItExperiments: role.tryItExperiments,
    provenance: {
      label: 'Rule-based (no AI)',
      source: role.source,
      retrievedAt: role.lastVerified,
    },
  }));

  const inferredSkills = inferSkillsFromHobbies(params.input);

  let revisionNote: string | undefined;
  if (params.previousResult) {
    const oldTop = params.previousResult.recommendations.map((r) => r.roleTitle).join(', ');
    const newTop = recommendations.map((r) => r.roleTitle).join(', ');
    revisionNote =
      oldTop === newTop
        ? 'Updated your preferences; top role matches remained stable, with refreshed supporting signals.'
        : `Preferences revised: top suggestions shifted from [${oldTop}] to [${newTop}].`;
  }

  return {
    id: crypto.randomUUID(),
    userId: params.userId,
    input: params.input,
    careerFamilies: Array.from(familyMap.values()),
    recommendations,
    inferredSkills,
    revisionNote,
    provenance: {
      label: 'Rule-based (no AI)',
      source: 'PATHFINDER exploratory signal matcher',
      retrievedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  };
}
