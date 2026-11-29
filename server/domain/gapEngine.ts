import crypto from 'node:crypto';
import type {
  CuratedRole,
  ExtractedRequirement,
  GapAnalysis,
  GapMatchStatus,
  JDAnalysis,
  ProjectRecommendation,
  ProvenanceInfo,
  RequirementComparison,
  SkillLevel,
  UserSkill,
} from '../../shared/types.js';

export function normalizeSkillName(raw: string): string {
  const s = raw.trim().toLowerCase().replace(/\s+/g, ' ');
  const aliases: Record<string, string> = {
    'js': 'javascript',
    'ts': 'typescript',
    'reactjs': 'react',
    'react.js': 'react',
    'nodejs': 'node.js',
    'node': 'node.js',
    'postgres': 'postgresql',
    'rest': 'rest apis',
    'restful apis': 'rest apis',
    'rest api': 'rest apis',
    'k8s': 'kubernetes',
    'c': 'embedded c',
    'nist': 'compliance',
    'nist csf': 'compliance',
    'iso 27001': 'compliance',
    'soc 2': 'compliance',
    'owasp': 'web security',
    'siem': 'siem & log analysis',
    'log analysis': 'siem & log analysis',
    'i2c': 'serial protocols',
    'spi': 'serial protocols',
    'uart': 'serial protocols',
    'freertos': 'rtos',
    'ci cd': 'ci/cd',
    'cicd': 'ci/cd',
    'a11y': 'accessibility',
    'wcag': 'accessibility',
    'excel': 'excel & spreadsheets',
    'spreadsheets': 'excel & spreadsheets',
    'communication': 'stakeholder communication',
  };
  return aliases[s] || s;
}

const LEVEL_RANK: Record<SkillLevel, number> = {
  beginner: 1,
  intermediate: 2,
  advanced: 3,
};

const KNOWN_SKILL_KEYWORDS: { keyword: string; skillName: string; category: ExtractedRequirement['category'] }[] = [
  { keyword: 'typescript', skillName: 'TypeScript', category: 'technical' },
  { keyword: 'javascript', skillName: 'JavaScript', category: 'technical' },
  { keyword: 'react', skillName: 'React', category: 'technical' },
  { keyword: 'node.js', skillName: 'Node.js', category: 'technical' },
  { keyword: 'python', skillName: 'Python', category: 'technical' },
  { keyword: 'sql', skillName: 'SQL', category: 'technical' },
  { keyword: 'postgresql', skillName: 'PostgreSQL', category: 'technical' },
  { keyword: 'rest api', skillName: 'REST APIs', category: 'technical' },
  { keyword: 'docker', skillName: 'Docker', category: 'technical' },
  { keyword: 'kubernetes', skillName: 'Kubernetes', category: 'technical' },
  { keyword: 'ci/cd', skillName: 'CI/CD', category: 'technical' },
  { keyword: 'git', skillName: 'Git', category: 'technical' },
  { keyword: 'linux', skillName: 'Linux', category: 'technical' },
  { keyword: 'nist', skillName: 'Compliance', category: 'domain' },
  { keyword: 'iso 27001', skillName: 'Compliance', category: 'domain' },
  { keyword: 'compliance', skillName: 'Compliance', category: 'domain' },
  { keyword: 'risk assessment', skillName: 'Risk Assessment', category: 'domain' },
  { keyword: 'risk register', skillName: 'Risk Assessment', category: 'domain' },
  { keyword: 'security control', skillName: 'Security Controls', category: 'technical' },
  { keyword: 'iam', skillName: 'Security Controls', category: 'technical' },
  { keyword: 'owasp', skillName: 'Web Security', category: 'technical' },
  { keyword: 'authentication', skillName: 'Authentication', category: 'technical' },
  { keyword: 'siem', skillName: 'SIEM & Log Analysis', category: 'technical' },
  { keyword: 'incident response', skillName: 'Incident Response', category: 'domain' },
  { keyword: 'embedded c', skillName: 'Embedded C', category: 'technical' },
  { keyword: 'rtos', skillName: 'RTOS', category: 'technical' },
  { keyword: 'i2c', skillName: 'Serial Protocols (I2C/SPI/UART)', category: 'technical' },
  { keyword: 'spi', skillName: 'Serial Protocols (I2C/SPI/UART)', category: 'technical' },
  { keyword: 'uart', skillName: 'Serial Protocols (I2C/SPI/UART)', category: 'technical' },
  { keyword: 'accessibility', skillName: 'Accessibility', category: 'technical' },
  { keyword: 'wcag', skillName: 'Accessibility', category: 'technical' },
  { keyword: 'machine learning', skillName: 'Machine Learning', category: 'technical' },
  { keyword: 'statistics', skillName: 'Statistics', category: 'domain' },
  { keyword: 'communication', skillName: 'Stakeholder Communication', category: 'non_technical' },
  { keyword: 'financial', skillName: 'Financial Statements', category: 'domain' },
  { keyword: 'excel', skillName: 'Excel & Spreadsheets', category: 'technical' },
  { keyword: 'automated test', skillName: 'Automated Testing', category: 'technical' },
  { keyword: 'playwright', skillName: 'Automated Testing', category: 'technical' },
];

/**
 * Deterministic fallback JD extractor when AI is disabled, rate-limited, or invalid.
 * Parses actual sentences from pasted JDs and merges curated role expectations honestly.
 */
export function buildDeterministicJDAnalysis(params: {
  userId: string;
  targetGoalId: string;
  roleTitle: string;
  companyName?: string;
  rawJdText?: string;
  matchedRole?: CuratedRole;
  reasonNote?: string;
}): JDAnalysis {
  const now = new Date().toISOString();
  const hasJd = Boolean(params.rawJdText && params.rawJdText.trim().length > 20);
  const sentences = (params.rawJdText || '')
    .split(/[\n.]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 8);

  const requirements: ExtractedRequirement[] = [];
  const seenNormalized = new Set<string>();
  const toolsAndTech: string[] = [];

  if (hasJd) {
    const preferredIdx = (params.rawJdText || '').toLowerCase().search(/preferred|nice to have|desirable|bonus/);
    for (const sentence of sentences) {
      const lower = sentence.toLowerCase();
      const sentencePos = (params.rawJdText || '').toLowerCase().indexOf(lower);
      const isPreferredSection = preferredIdx >= 0 && sentencePos >= preferredIdx;

      for (const kw of KNOWN_SKILL_KEYWORDS) {
        if (lower.includes(kw.keyword)) {
          const norm = normalizeSkillName(kw.skillName);
          if (!seenNormalized.has(norm)) {
            seenNormalized.add(norm);
            if (kw.category === 'technical' || kw.category === 'tool') toolsAndTech.push(kw.skillName);
            const importance = isPreferredSection || lower.includes('familiarity') || lower.includes('plus')
              ? 'desirable'
              : 'essential';
            requirements.push({
              skillName: kw.skillName,
              normalizedName: norm,
              category: kw.category,
              importance,
              importanceReason:
                importance === 'desirable'
                  ? 'Marked as preferred/familiarity in supplied JD text'
                  : 'Listed under core/required duties in supplied JD text',
              targetLevel: lower.includes('strong') || lower.includes('deep') ? 'intermediate' : 'beginner',
              sourceQuote: sentence.slice(0, 180),
              provenance: {
                label: 'Public job description',
                source: 'User-supplied JD text (rule-based parser)',
                retrievedAt: now,
              },
            });
          }
        }
      }
    }
  }

  if (params.matchedRole) {
    for (const rs of params.matchedRole.requiredSkills) {
      if (!seenNormalized.has(rs.normalizedName)) {
        seenNormalized.add(rs.normalizedName);
        requirements.push({
          skillName: rs.skillName,
          normalizedName: rs.normalizedName,
          category: rs.category,
          importance: rs.importance,
          importanceReason: hasJd
            ? 'Curated role taxonomy supplement (not explicitly named in JD)'
            : `Industry-level expectation for ${params.matchedRole.title}`,
          targetLevel: rs.targetLevel,
          sourceQuote: hasJd
            ? `Industry-level taxonomy supplement (${params.matchedRole.title})`
            : `Industry-level expectation (${params.matchedRole.source})`,
          provenance: {
            label: hasJd ? 'Industry-level expectation' : 'Curated PATHFINDER data',
            source: params.matchedRole.source,
            retrievedAt: params.matchedRole.lastVerified,
          },
        });
      }
    }
  }

  if (requirements.length === 0) {
    requirements.push(
      {
        skillName: 'Problem Solving & Systems Thinking',
        normalizedName: 'problem solving',
        category: 'non_technical',
        importance: 'essential',
        importanceReason: 'Industry-level baseline expectation',
        targetLevel: 'beginner',
        sourceQuote: 'Industry-level expectation',
        provenance: { label: 'Industry-level expectation', source: 'PATHFINDER baseline rule' },
      },
      {
        skillName: 'Stakeholder Communication',
        normalizedName: 'stakeholder communication',
        category: 'non_technical',
        importance: 'essential',
        importanceReason: 'Industry-level baseline expectation',
        targetLevel: 'beginner',
        sourceQuote: 'Industry-level expectation',
        provenance: { label: 'Industry-level expectation', source: 'PATHFINDER baseline rule' },
      },
    );
  }

  const responsibilities = sentences
    .filter((s) => /assist|build|maintain|design|analyze|review|prepare|implement|monitor|write|develop/i.test(s))
    .slice(0, 6)
    .map((s) => ({ text: s.slice(0, 220), sourceQuote: s.slice(0, 160) }));

  if (responsibilities.length === 0 && params.matchedRole) {
    for (const day of params.matchedRole.dayToDay) {
      responsibilities.push({
        text: day,
        sourceQuote: `Curated day-to-day expectation for ${params.matchedRole.title}`,
      });
    }
  }

  const provenance: ProvenanceInfo = {
    label: 'Rule-based (no AI)',
    source: params.reasonNote || 'Deterministic PATHFINDER extractor',
    retrievedAt: now,
  };

  return {
    id: crypto.randomUUID(),
    userId: params.userId,
    targetGoalId: params.targetGoalId,
    roleTitle: params.roleTitle,
    companyName: params.companyName || undefined,
    domain: params.matchedRole?.domain || 'Technology & Applied Roles',
    experienceLevel: /senior|staff|lead/i.test(params.rawJdText || '')
      ? 'Experienced / Mid-Senior'
      : 'Entry-Level / Junior / Intern',
    responsibilities,
    requirements,
    toolsAndTech: toolsAndTech.length ? toolsAndTech : requirements.filter((r) => r.category === 'technical').map((r) => r.skillName).slice(0, 6),
    qualifications: sentences.filter((s) => /degree|b\.?tech|b\.?sc|bachelor|graduate|experience|familiarity/i.test(s)).slice(0, 4),
    softSkills: requirements.filter((r) => r.category === 'non_technical').map((r) => r.skillName),
    companySpecificAvailable: Boolean(params.companyName && hasJd),
    companyEvidenceNote: params.companyName
      ? hasJd
        ? `Extracted directly from the ${params.companyName} job description you supplied; PATHFINDER never invents unverified internal company stacks.`
        : `Verified company-specific tech stack data for ${params.companyName} is unavailable without a pasted JD; showing clearly labelled industry-level role expectations.`
      : 'Showing requirements grounded in your supplied role/JD and curated role taxonomy.',
    provenance,
    analyzedAt: now,
  };
}

/**
 * Deterministic Gap Engine: compares extracted requirements against user's labelled skill evidence.
 * Never fabricates readiness scores — reports exact evidenced counts and a documented Evidence Coverage Index.
 */
export function computeGapAnalysis(params: {
  userId: string;
  targetGoalId: string;
  jdAnalysis: JDAnalysis;
  userSkills: UserSkill[];
}): GapAnalysis {
  const skillByNorm = new Map<string, UserSkill>();
  for (const sk of params.userSkills) {
    skillByNorm.set(normalizeSkillName(sk.name), sk);
  }

  const comparisons: RequirementComparison[] = [];
  const strengths: string[] = [];
  const gaps: string[] = [];
  const missingEvidence: string[] = [];
  const nextAssessments: string[] = [];

  let strongCount = 0;
  let partialCount = 0;
  let gapCount = 0;
  let unassessedCount = 0;
  let verifiedEvidenceCount = 0;

  for (const req of params.jdAnalysis.requirements) {
    const matched = skillByNorm.get(normalizeSkillName(req.skillName));
    let status: GapMatchStatus = 'gap';
    let evidenceSummary = 'No matching skill record in your profile yet.';
    let missingEvidenceNote = `Need practical evidence or assessment for ${req.skillName} (${req.targetLevel} level).`;
    let nextAction = `Take a ${req.skillName} skill check or complete a small ${req.skillName} build.`;

    if (!matched || matched.evidenceStatus === 'not_assessed') {
      if (matched && matched.evidenceStatus === 'not_assessed') {
        status = 'unassessed';
        unassessedCount++;
        evidenceSummary = `Listed as "${matched.name}" (${matched.level}), but marked Not Assessed.`;
        missingEvidence.push(`${req.skillName} is listed on your profile without verification.`);
      } else {
        status = 'gap';
        gapCount++;
        gaps.push(`${req.skillName} (${req.importance})`);
        missingEvidence.push(`Missing profile evidence for ${req.skillName}.`);
      }
      nextAssessments.push(`Assess ${req.skillName} (${req.targetLevel})`);
    } else {
      const isStrongEvidence =
        matched.evidenceStatus === 'demonstrated' ||
        matched.evidenceStatus === 'project_supported' ||
        matched.evidenceStatus === 'assessed';
      const meetsLevel = LEVEL_RANK[matched.level] >= LEVEL_RANK[req.targetLevel];

      if (isStrongEvidence) verifiedEvidenceCount++;

      if (isStrongEvidence && meetsLevel) {
        status = 'strong';
        strongCount++;
        strengths.push(`${req.skillName} (${matched.evidenceStatus.replace('_', ' ')}, ${matched.level})`);
        evidenceSummary = `Supported by ${matched.evidenceStatus.replace('_', ' ')} evidence (${matched.source}, confidence ${Math.round(matched.confidence * 100)}%).`;
        missingEvidenceNote = 'Evidence satisfies target requirement.';
        nextAction = 'Keep sharp via portfolio documentation.';
      } else if (matched.evidenceStatus === 'inferred') {
        status = 'partial';
        partialCount++;
        evidenceSummary = `Inferred from hobby/activity (${matched.source}) — inferred skills are unverified until assessed or demonstrated.`;
        missingEvidenceNote = `Upgrade "${req.skillName}" from Inferred to Assessed or Project-Supported.`;
        missingEvidence.push(`${req.skillName} is only hobby-inferred, not verified.`);
        nextAssessments.push(`Verify inferred skill: ${req.skillName}`);
        nextAction = `Take an adaptive check or accept/demonstrate ${req.skillName} in a project.`;
      } else if (matched.evidenceStatus === 'self_reported') {
        status = 'partial';
        partialCount++;
        evidenceSummary = `Self-reported at ${matched.level} level (${matched.source}). Needs assessment or project proof.`;
        missingEvidenceNote = `Self-report alone does not verify ${req.skillName}.`;
        missingEvidence.push(`${req.skillName} is self-reported only (no assessment/project proof).`);
        nextAssessments.push(`Verify self-reported ${req.skillName}`);
        nextAction = `Complete an assessment or attach a project using ${req.skillName}.`;
      } else {
        // Strong evidence status, but lower level than target (e.g., beginner vs intermediate)
        status = 'partial';
        partialCount++;
        evidenceSummary = `Evidenced via ${matched.evidenceStatus.replace('_', ' ')} at ${matched.level} level; target requires ${req.targetLevel}.`;
        missingEvidenceNote = `Bridge ${matched.level} → ${req.targetLevel} depth with an applied project.`;
        nextAction = `Build an intermediate ${req.skillName} task or project.`;
      }
    }

    comparisons.push({
      requirement: req,
      status,
      userSkill: matched,
      evidenceSummary,
      missingEvidenceNote,
      nextAssessmentAction: nextAction,
    });
  }

  const total = Math.max(1, params.jdAnalysis.requirements.length);
  // Documented deterministic coverage index formula:
  // Strong verified match = 1.0 weight; Partial/Unverified = 0.45 weight; Gap/Unassessed = 0.0
  const rawScore = ((strongCount * 1.0 + partialCount * 0.45) / total) * 100;
  const coverageIndexPercent = Math.round(rawScore);

  return {
    id: crypto.randomUUID(),
    userId: params.userId,
    targetGoalId: params.targetGoalId,
    jdAnalysisId: params.jdAnalysis.id,
    comparisons,
    strengths,
    gaps,
    missingEvidence,
    nextAssessments: Array.from(new Set(nextAssessments)).slice(0, 6),
    coverageSummary: {
      strongCount,
      partialCount,
      gapCount,
      unassessedCount,
      totalRequirements: params.jdAnalysis.requirements.length,
      evidencedCount: strongCount + partialCount,
      verifiedEvidenceCount,
      coverageIndexPercent,
      formulaNote:
        'Deterministic formula: ((Strong × 1.0) + (Partial × 0.45)) / Total Requirements × 100. Not a hiring probability.',
      evidenceQualityNote: `${verifiedEvidenceCount} of ${params.jdAnalysis.requirements.length} requirements have verified evidence (assessed/demonstrated/project_supported); ${partialCount} rely on self-reported, inferred, or lower-level evidence.`,
    },
    provenance: {
      label: 'Rule-based (no AI)',
      source: 'PATHFINDER deterministic evidence-matching engine',
      retrievedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  };
}

export interface RawProjectTemplate {
  id: string;
  roleIds: string[];
  title: string;
  problemStatement: string;
  whyItMatters: string;
  targetRequirementsDemonstrated: string[];
  roleRelevance: string;
  skillsDeveloped: string[];
  tools: string[];
  deliverable: string;
  portfolioPresentationGuide: string;
  variants: { beginner: string; intermediate: string; advanced: string };
  estimatedHours: number;
  researchSourceIds: string[];
}

export interface ResearchSourceItem {
  id: string;
  title: string;
  url: string;
  publisher: string;
  kind: 'standard' | 'dataset' | 'official_docs' | 'verified_url';
  domains: string[];
  summary: string;
  lastVerified: string;
}

export function buildDeterministicProjectRecommendations(params: {
  userId: string;
  targetGoalId: string;
  roleTitle: string;
  companyName?: string;
  matchedRoleId?: string;
  gapAnalysis: GapAnalysis;
  templates: RawProjectTemplate[];
  researchSources: ResearchSourceItem[];
  weeklyHours: number;
}): ProjectRecommendation[] {
  const gapSkillNorms = new Set(
    params.gapAnalysis.comparisons
      .filter((c) => c.status !== 'strong')
      .map((c) => normalizeSkillName(c.requirement.skillName)),
  );

  const scored = params.templates
    .map((t) => {
      let score = 0;
      if (params.matchedRoleId && t.roleIds.includes(params.matchedRoleId)) score += 10;
      for (const s of t.skillsDeveloped) {
        if (gapSkillNorms.has(normalizeSkillName(s))) score += 3;
      }
      return { t, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 3);

  const sourceMap = new Map(params.researchSources.map((s) => [s.id, s]));
  const now = new Date().toISOString();

  return scored.map(({ t }) => {
    const matchedSources = t.researchSourceIds
      .map((id) => sourceMap.get(id))
      .filter((s): s is ResearchSourceItem => Boolean(s));

    const weeksEstimate = Math.max(1, Math.ceil(t.estimatedHours / Math.max(2, params.weeklyHours)));
    const difficulty: SkillLevel = params.weeklyHours <= 5 ? 'beginner' : 'intermediate';

    return {
      id: crypto.randomUUID(),
      userId: params.userId,
      targetGoalId: params.targetGoalId,
      roleId: params.matchedRoleId,
      title: t.title,
      problemStatement: t.problemStatement,
      whyItMatters: t.whyItMatters,
      targetRequirementsDemonstrated: t.targetRequirementsDemonstrated,
      roleRelevance: t.roleRelevance,
      roleRelevanceProvenance: {
        label: 'Curated PATHFINDER data',
        source: 'PATHFINDER curated role project matrix',
        retrievedAt: '2026-11-29',
      },
      companyRelevanceNote: params.companyName
        ? `Selected to address gaps seen in your ${params.companyName} target requirements; ${params.companyName} does not endorse or mandate this specific project.`
        : 'Addresses core industry-level requirements for this role.',
      companyRelevanceProvenance: {
        label: params.companyName ? 'Industry-level expectation' : 'Curated PATHFINDER data',
        source: params.companyName
          ? 'Rule-based gap alignment (no company endorsement implied)'
          : 'Curated PATHFINDER project catalog',
        retrievedAt: now,
      },
      skillsDeveloped: t.skillsDeveloped,
      tools: t.tools,
      deliverable: t.deliverable,
      portfolioPresentationGuide: t.portfolioPresentationGuide,
      difficulty,
      variants: t.variants,
      feasibilityNote: `Estimated ~${t.estimatedHours}h (~${weeksEstimate} week${weeksEstimate > 1 ? 's' : ''} at your ${params.weeklyHours}h/week pace). Start with the Beginner variant if short on time.`,
      estimatedHours: t.estimatedHours,
      researchBrief: {
        background: `${t.problemStatement} Grounded in curated standards and public datasets so you can cite verifiable benchmarks rather than toy examples.`,
        methodology: [
          'Define scope and verifiable acceptance criteria before coding/writing.',
          'Use verified open standards or public datasets listed below; document assumptions.',
          'Run repeatable validation/tests and capture reproducible evidence outputs.',
        ],
        architectureStages: [
          'Stage 1 — Problem & specification setup (2h)',
          `Stage 2 — Core implementation using ${t.tools.slice(0, 2).join(' + ')} (${Math.max(3, t.estimatedHours - 4)}h)`,
          'Stage 3 — Validation, edge-case checks & portfolio write-up (2h)',
        ],
        validationAndTesting: [
          'Verify all documented edge cases with repeatable tests or checklist evidence.',
          'Document explicit limitations and what your project does NOT prove.',
        ],
        documentationChecklist: [
          'Problem statement & why it matters',
          'Your exact contribution & design decisions',
          'Reproducible test / validation output',
          'Limitations & next extensions',
        ],
        limitationsAndExtensions: [
          'Scope intentionally fits early-career time budgets; extend via the Advanced variant once core tests pass.',
        ],
        verifiedSources: matchedSources.map((src) => ({
          title: src.title,
          url: src.url,
          publisher: src.publisher,
          kind: src.kind,
          lastVerified: src.lastVerified,
        })),
        sourceProvenance: {
          label: 'Verified source',
          source: matchedSources.map((s) => s.publisher).join(', ') || 'Curated PATHFINDER sources',
          retrievedAt: '2026-11-29',
        },
        adaptationProvenance: {
          label: 'Rule-based (no AI)',
          source: 'PATHFINDER deterministic project matcher',
          retrievedAt: now,
        },
      },
      overallProvenance: {
        label: 'Rule-based (no AI)',
        source: 'PATHFINDER deterministic project selector',
        retrievedAt: now,
      },
    };
  });
}
