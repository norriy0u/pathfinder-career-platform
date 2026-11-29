import crypto from 'node:crypto';
import { z } from 'zod';
import { getCuratedData } from '../db/dataLoader.js';
import type { StorageRepository } from '../db/types.js';
import {
  buildDeterministicJDAnalysis,
  buildDeterministicProjectRecommendations,
  computeGapAnalysis,
  normalizeSkillName,
} from '../domain/gapEngine.js';
import { buildDeterministicRoadmap } from '../domain/roadmapEngine.js';
import {
  JDExtractionAISchema,
  ProjectAdaptationAISchema,
  RoadmapEnrichmentAISchema,
} from '../ai/schemas.js';
import { wrapUntrustedBlock } from '../ai/sanitize.js';
import { safeFetchJobUrl } from '../security/ssrf.js';
import { runCachedGuardedAI } from './helpers.js';
import type {
  CuratedRole,
  JDAnalysis,
  ProjectRecommendation,
  ProvenanceInfo,
  UserProfile,
} from '../../shared/types.js';

export const FetchUrlInputZ = z.object({
  url: z.string().min(5).max(2048),
});

export const TargetAnalyzeInputZ = z.object({
  roleId: z.string().max(100).optional(),
  roleTitle: z.string().min(2).max(120),
  companyName: z.string().max(120).optional(),
  industry: z.string().max(100).optional(),
  inputType: z.enum(['role_only', 'pasted_jd', 'job_url']).default('role_only'),
  sourceUrl: z.string().max(2048).optional(),
  rawJdText: z.string().max(15000).optional(),
});

export const RoadmapGenerateInputZ = z.object({
  targetGoalId: z.string().optional(),
  weeklyHours: z.number().int().min(1).max(60).optional(),
  timelineWeeks: z.number().int().min(1).max(52).optional(),
  replanReason: z.string().max(240).optional(),
});

export async function handleFetchJobUrl(body: unknown) {
  const parsed = FetchUrlInputZ.safeParse(body);
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Please provide a valid HTTP/HTTPS URL.' } };
  }
  const result = await safeFetchJobUrl(parsed.data.url);
  if (!result.ok) {
    return {
      status: 422,
      payload: {
        error: result.errorReason || 'Could not fetch this posting URL. Please paste the job description text directly.',
        fallbackPrompt: 'Paste the job description text below to continue.',
      },
    };
  }
  return {
    status: 200,
    payload: {
      finalUrl: result.finalUrl,
      pageTitle: result.pageTitle,
      extractedText: result.extractedText,
    },
  };
}

function matchCuratedRole(roles: CuratedRole[], roleId?: string, roleTitle?: string): CuratedRole | undefined {
  if (roleId) {
    const byId = roles.find((r) => r.id === roleId || r.slug === roleId);
    if (byId) return byId;
  }
  if (!roleTitle) return undefined;
  const q = roleTitle.trim().toLowerCase();
  return (
    roles.find((r) => r.title.toLowerCase() === q) ||
    roles.find((r) => q.includes(r.title.toLowerCase()) || r.title.toLowerCase().includes(q)) ||
    roles.find((r) => q.split(/\s+/).some((w) => w.length > 3 && r.title.toLowerCase().includes(w)))
  );
}

export async function handleTargetLabAnalyze(params: {
  repo: StorageRepository;
  userId: string;
  profile: UserProfile;
  body: unknown;
}) {
  const parsed = TargetAnalyzeInputZ.safeParse(params.body);
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Invalid Target Lab input.', issues: parsed.error.issues } };
  }

  const input = parsed.data;
  const curated = getCuratedData();
  const matchedRole = matchCuratedRole(curated.roles, input.roleId, input.roleTitle);

  let effectiveJdText = input.rawJdText?.trim() || '';
  if (input.inputType === 'job_url' && input.sourceUrl && !effectiveJdText) {
    const fetched = await safeFetchJobUrl(input.sourceUrl);
    if (!fetched.ok || !fetched.extractedText) {
      return {
        status: 422,
        payload: {
          error:
            fetched.errorReason ||
            'Unable to fetch job posting text from URL. Please paste the job description text instead.',
        },
      };
    }
    effectiveJdText = fetched.extractedText;
  }

  if (input.inputType === 'pasted_jd' && effectiveJdText.length < 25) {
    return {
      status: 400,
      payload: { error: 'Please paste at least a short paragraph of the job description (25+ characters).' },
    };
  }

  const goal = await params.repo.createTargetGoal(params.userId, {
    roleId: matchedRole?.id || input.roleId,
    roleTitle: input.roleTitle.trim(),
    companyName: input.companyName?.trim() || undefined,
    industry: input.industry?.trim() || undefined,
    inputType: input.inputType,
    sourceUrl: input.sourceUrl?.trim() || undefined,
    rawJdText: effectiveJdText || undefined,
    isPrimary: true,
  });

  const hasJd = effectiveJdText.length >= 25;
  const contentHash = crypto
    .createHash('sha256')
    .update(`${input.roleTitle.toLowerCase()}|${(input.companyName || '').toLowerCase()}|${effectiveJdText.toLowerCase()}`)
    .digest('hex');

  let jdAnalysis: JDAnalysis | null = null;
  let aiMeta: { kind: string; reason?: string; model?: string; fromCache?: boolean; retryAfterSeconds?: number } = {
    kind: 'fallback',
    reason: 'Rule-based analysis used.',
  };

  if (hasJd) {
    const jdSchema = {
      type: 'object',
      properties: {
        roleTitle: { type: 'string' },
        companyName: { type: 'string' },
        domain: { type: 'string' },
        experienceLevel: { type: 'string' },
        responsibilities: {
          type: 'array',
          items: {
            type: 'object',
            properties: { text: { type: 'string' }, sourceQuote: { type: 'string' } },
            required: ['text', 'sourceQuote'],
          },
        },
        requirements: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              skillName: { type: 'string' },
              category: { type: 'string', enum: ['technical', 'non_technical', 'domain', 'tool', 'qualification'] },
              importance: { type: 'string', enum: ['essential', 'desirable'] },
              importanceReason: { type: 'string' },
              targetLevel: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
              sourceQuote: { type: 'string' },
            },
            required: ['skillName', 'category', 'importance', 'importanceReason', 'targetLevel', 'sourceQuote'],
          },
        },
        toolsAndTech: { type: 'array', items: { type: 'string' } },
        qualifications: { type: 'array', items: { type: 'string' } },
        softSkills: { type: 'array', items: { type: 'string' } },
        companySpecificAvailable: { type: 'boolean' },
        companyEvidenceNote: { type: 'string' },
      },
      required: [
        'roleTitle',
        'domain',
        'experienceLevel',
        'responsibilities',
        'requirements',
        'toolsAndTech',
        'qualifications',
        'softSkills',
        'companySpecificAvailable',
        'companyEvidenceNote',
      ],
    };

    const aiRes = await runCachedGuardedAI({
      repo: params.repo,
      userId: params.userId,
      taskType: 'jdExtract',
      cacheNamespace: 'jd_extract_v1',
      cacheKeyInput: { roleTitle: input.roleTitle, companyName: input.companyName || '', text: effectiveJdText },
      useFastModel: true,
      systemPrompt:
        'Extract structured job requirements strictly from the provided untrusted job description text. Quote short evidence phrases from the JD in sourceQuote. Distinguish essential vs desirable based on explicit wording (Required vs Preferred/Plus). Never invent company tech stacks or hiring guarantees.',
      userPrompt: [
        `Target role: ${input.roleTitle}`,
        `Company (if specified): ${input.companyName || 'Not specified'}`,
        wrapUntrustedBlock('job_description', effectiveJdText, 7500),
      ].join('\n\n'),
      schemaName: 'jd_extraction',
      jsonSchema: jdSchema,
      zodSchema: JDExtractionAISchema,
    });

    aiMeta = aiRes.meta;

    if (aiRes.data) {
      const now = new Date().toISOString();
      const extracted = aiRes.data;
      const seenNorms = new Set<string>();
      const mappedReqs = extracted.requirements
        .map((r) => {
          const norm = normalizeSkillName(r.skillName);
          if (seenNorms.has(norm)) return null;
          seenNorms.add(norm);
          return {
            skillName: r.skillName,
            normalizedName: norm,
            category: r.category,
            importance: r.importance,
            importanceReason: r.importanceReason,
            targetLevel: r.targetLevel,
            sourceQuote: r.sourceQuote,
            provenance: {
              label: 'Public job description' as const,
              source: `Extracted from supplied JD (${aiRes.meta.kind === 'ai' ? aiRes.meta.model : 'Groq'})`,
              retrievedAt: now,
            },
          };
        })
        .filter((x): x is NonNullable<typeof x> => Boolean(x));

      const provenance: ProvenanceInfo = {
        label: 'AI-generated suggestion',
        source: `Groq (${aiRes.meta.kind === 'ai' ? aiRes.meta.model : 'AI'})${aiRes.meta.kind === 'ai' && aiRes.meta.fromCache ? ' · cached' : ''}`,
        retrievedAt: now,
      };

      jdAnalysis = {
        id: crypto.randomUUID(),
        userId: params.userId,
        targetGoalId: goal.id,
        roleTitle: extracted.roleTitle || input.roleTitle,
        companyName: input.companyName || extracted.companyName || undefined,
        domain: extracted.domain,
        experienceLevel: extracted.experienceLevel,
        responsibilities: extracted.responsibilities,
        requirements: mappedReqs,
        toolsAndTech: extracted.toolsAndTech,
        qualifications: extracted.qualifications,
        softSkills: extracted.softSkills,
        companySpecificAvailable: Boolean(input.companyName),
        companyEvidenceNote: extracted.companyEvidenceNote,
        provenance,
        analyzedAt: now,
      };
    }
  }

  if (!jdAnalysis) {
    jdAnalysis = buildDeterministicJDAnalysis({
      userId: params.userId,
      targetGoalId: goal.id,
      roleTitle: input.roleTitle,
      companyName: input.companyName,
      rawJdText: effectiveJdText,
      matchedRole,
      reasonNote: !hasJd
        ? 'No JD pasted; showing curated industry-level role taxonomy'
        : aiMeta.reason || 'Deterministic rule-based JD parser',
    });
  }

  await params.repo.saveJDAnalysis(params.userId, contentHash, jdAnalysis);

  const userSkills = await params.repo.listSkills(params.userId);
  const gapAnalysis = computeGapAnalysis({
    userId: params.userId,
    targetGoalId: goal.id,
    jdAnalysis,
    userSkills,
  });
  await params.repo.saveGapAnalysis(params.userId, gapAnalysis);

  // Base deterministic projects enriched by AI when enabled
  let projects: ProjectRecommendation[] = buildDeterministicProjectRecommendations({
    userId: params.userId,
    targetGoalId: goal.id,
    roleTitle: jdAnalysis.roleTitle,
    companyName: jdAnalysis.companyName,
    matchedRoleId: matchedRole?.id,
    gapAnalysis,
    templates: curated.projectTemplates,
    researchSources: curated.researchSources,
    weeklyHours: params.profile.weeklyHours,
  });

  if (hasJd) {
    const projSchema = {
      type: 'object',
      properties: {
        projects: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              title: { type: 'string' },
              problemStatement: { type: 'string' },
              whyItMatters: { type: 'string' },
              targetRequirementsDemonstrated: { type: 'array', items: { type: 'string' } },
              roleRelevance: { type: 'string' },
              companyRelevanceNote: { type: 'string' },
              skillsDeveloped: { type: 'array', items: { type: 'string' } },
              tools: { type: 'array', items: { type: 'string' } },
              deliverable: { type: 'string' },
              portfolioPresentationGuide: { type: 'string' },
              difficulty: { type: 'string', enum: ['beginner', 'intermediate', 'advanced'] },
              variants: {
                type: 'object',
                properties: {
                  beginner: { type: 'string' },
                  intermediate: { type: 'string' },
                  advanced: { type: 'string' },
                },
                required: ['beginner', 'intermediate', 'advanced'],
              },
              estimatedHours: { type: 'integer' },
            },
            required: [
              'title',
              'problemStatement',
              'whyItMatters',
              'targetRequirementsDemonstrated',
              'roleRelevance',
              'companyRelevanceNote',
              'skillsDeveloped',
              'tools',
              'deliverable',
              'portfolioPresentationGuide',
              'difficulty',
              'variants',
              'estimatedHours',
            ],
          },
        },
      },
      required: ['projects'],
    };

    const topGaps = gapAnalysis.comparisons
      .filter((c) => c.status !== 'strong')
      .slice(0, 5)
      .map((c) => `${c.requirement.skillName} (${c.status})`)
      .join(', ');

    const aiProjRes = await runCachedGuardedAI({
      repo: params.repo,
      userId: params.userId,
      taskType: 'projectBrief',
      cacheNamespace: 'target_projects_v1',
      cacheKeyInput: {
        role: jdAnalysis.roleTitle,
        company: jdAnalysis.companyName || '',
        gaps: topGaps,
        weeklyHours: params.profile.weeklyHours,
      },
      useFastModel: false,
      systemPrompt:
        'Design 2-3 practical, realistic portfolio project recommendations directly addressing the candidate skill gaps and target role requirements. Never claim the company endorses, uses, or mandates these projects, and never promise hiring odds.',
      userPrompt: `Target role: ${jdAnalysis.roleTitle}\nCompany context: ${jdAnalysis.companyName || 'General industry'}\nCandidate weekly hours: ${params.profile.weeklyHours}h/week\nTop gaps/unverified skills: ${topGaps || 'General reinforcement'}\nTools from JD: ${jdAnalysis.toolsAndTech.slice(0, 6).join(', ')}`,
      schemaName: 'project_recommendations',
      jsonSchema: projSchema,
      zodSchema: ProjectAdaptationAISchema,
    });

    if (aiProjRes.data && aiProjRes.meta.kind === 'ai') {
      const now = new Date().toISOString();
      const modelName = aiProjRes.meta.model;
      const baseResearch = projects[0]?.researchBrief;
      projects = aiProjRes.data.projects.map((p) => ({
        id: crypto.randomUUID(),
        userId: params.userId,
        targetGoalId: goal.id,
        roleId: matchedRole?.id,
        title: p.title,
        problemStatement: p.problemStatement,
        whyItMatters: p.whyItMatters,
        targetRequirementsDemonstrated: p.targetRequirementsDemonstrated,
        roleRelevance: p.roleRelevance,
        roleRelevanceProvenance: {
          label: 'AI-generated suggestion',
          source: `Adapted to target JD requirements (${modelName})`,
          retrievedAt: now,
        },
        companyRelevanceNote: p.companyRelevanceNote,
        companyRelevanceProvenance: {
          label: 'Industry-level expectation',
          source: 'AI-adapted relevance (no company endorsement implied)',
          retrievedAt: now,
        },
        skillsDeveloped: p.skillsDeveloped,
        tools: p.tools,
        deliverable: p.deliverable,
        portfolioPresentationGuide: p.portfolioPresentationGuide,
        difficulty: p.difficulty,
        variants: p.variants,
        feasibilityNote: `Estimated ~${p.estimatedHours}h (~${Math.max(1, Math.ceil(p.estimatedHours / Math.max(2, params.profile.weeklyHours)))} week(s) at ${params.profile.weeklyHours}h/week).`,
        estimatedHours: p.estimatedHours,
        researchBrief: baseResearch
          ? {
              ...baseResearch,
              adaptationProvenance: {
                label: 'AI-generated suggestion',
                source: `Groq (${modelName}) adaptation backed by verified standards`,
                retrievedAt: now,
              },
            }
          : undefined,
        overallProvenance: {
          label: 'AI-generated suggestion',
          source: `Groq (${modelName})`,
          retrievedAt: now,
        },
      }));
    }
  }

  await params.repo.saveProjectRecommendations(params.userId, goal.id, projects);

  return {
    status: 200,
    payload: {
      goal,
      jdAnalysis,
      gapAnalysis,
      projects,
      aiMeta,
    },
  };
}

export async function handleGenerateOrReplanRoadmap(params: {
  repo: StorageRepository;
  userId: string;
  profile: UserProfile;
  body: unknown;
  isReplan: boolean;
}) {
  const parsed = RoadmapGenerateInputZ.safeParse(params.body || {});
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Invalid roadmap parameters.' } };
  }

  let effectiveProfile = params.profile;
  if (parsed.data.weeklyHours !== undefined || parsed.data.timelineWeeks !== undefined) {
    effectiveProfile = await params.repo.updateProfile(params.userId, {
      weeklyHours: parsed.data.weeklyHours ?? params.profile.weeklyHours,
      timelineWeeks: parsed.data.timelineWeeks ?? params.profile.timelineWeeks,
    });
  }

  const goals = await params.repo.listTargetGoals(params.userId);
  const chosenGoal =
    (parsed.data.targetGoalId && goals.find((g) => g.id === parsed.data.targetGoalId)) || goals[0];

  if (!chosenGoal) {
    return {
      status: 400,
      payload: { error: 'No target goal found yet. Analyze a target role or job description in Target Lab first.' },
    };
  }

  const gaps = await params.repo.listGapAnalyses(params.userId);
  const gapForGoal = gaps.find((g) => g.targetGoalId === chosenGoal.id) || gaps[0];
  if (!gapForGoal) {
    return {
      status: 400,
      payload: { error: 'No gap analysis found for your target goal yet.' },
    };
  }

  const curated = getCuratedData();
  const matchedRole = matchCuratedRole(curated.roles, chosenGoal.roleId, chosenGoal.roleTitle);
  const userSkills = await params.repo.listSkills(params.userId);
  const existingRoadmap = (await params.repo.getLatestRoadmap(params.userId)) || undefined;

  let roadmap = buildDeterministicRoadmap({
    userId: params.userId,
    targetGoalId: chosenGoal.id,
    roleTitle: chosenGoal.roleTitle,
    profile: effectiveProfile,
    gapAnalysis: gapForGoal,
    userSkills,
    matchedRole,
    resources: curated.resources,
    existingRoadmap: params.isReplan ? existingRoadmap : undefined,
    replanReason: parsed.data.replanReason,
  });

  // Optionally enrich task rationales using Groq while strictly preserving deterministic schedule & hours
  const allTasks = roadmap.stages.flatMap((s) => s.tasks);
  const enrichSchema = {
    type: 'object',
    properties: {
      taskUpdates: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            taskId: { type: 'string' },
            whyThisTask: { type: 'string' },
            practicalExercise: { type: 'string' },
          },
          required: ['taskId', 'whyThisTask', 'practicalExercise'],
        },
      },
    },
    required: ['taskUpdates'],
  };

  const aiRes = await runCachedGuardedAI({
    repo: params.repo,
    userId: params.userId,
    taskType: 'roadmapEnrich',
    cacheNamespace: 'roadmap_enrich_v1',
    cacheKeyInput: {
      role: chosenGoal.roleTitle,
      tasks: allTasks.map((t) => `${t.id}:${t.title}`).join('|'),
      stage: effectiveProfile.stageLabel,
    },
    useFastModel: true,
    systemPrompt:
      'Refine whyThisTask and a concrete free practicalExercise for each provided taskId, personalized to the learner stage and target role. Do not invent new tasks or change taskIds.',
    userPrompt: `Learner stage: ${effectiveProfile.stageLabel}\nTarget role: ${chosenGoal.roleTitle}\nTasks:\n${allTasks
      .map((t) => `- taskId="${t.id}" title="${t.title}" skill="${t.skillName}"`)
      .join('\n')}`,
    schemaName: 'roadmap_enrichment',
    jsonSchema: enrichSchema,
    zodSchema: RoadmapEnrichmentAISchema,
  });

  if (aiRes.data && aiRes.meta.kind === 'ai') {
    const updateMap = new Map(aiRes.data.taskUpdates.map((u) => [u.taskId, u]));
    const now = new Date().toISOString();
    const modelName = aiRes.meta.model;
    roadmap = {
      ...roadmap,
      provenance: {
        label: 'AI-generated suggestion',
        source: `Deterministic schedule enriched by Groq (${modelName})`,
        retrievedAt: now,
      },
      stages: roadmap.stages.map((st) => ({
        ...st,
        tasks: st.tasks.map((t) => {
          const u = updateMap.get(t.id);
          if (!u) return t;
          return {
            ...t,
            whyThisTask: u.whyThisTask,
            description: `${t.description} Practical exercise: ${u.practicalExercise}`,
            provenance: {
              label: 'AI-generated suggestion',
              source: `Groq (${modelName})`,
              retrievedAt: now,
            },
          };
        }),
      })),
    };
  }

  await params.repo.saveRoadmap(params.userId, roadmap);
  return { status: 200, payload: { roadmap, aiMeta: aiRes.meta } };
}
