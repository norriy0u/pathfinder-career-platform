import crypto from 'node:crypto';
import { z } from 'zod';
import { getCuratedData } from '../db/dataLoader.js';
import type { StorageRepository } from '../db/types.js';
import { buildDeterministicDiscoverResult } from '../domain/discoverEngine.js';
import { gradeAssessmentSubmission, selectAdaptiveSessionItems } from '../domain/assessmentEngine.js';
import { computeGapAnalysis } from '../domain/gapEngine.js';
import { annotateOpportunityMatch, fetchCachedOrLiveOpportunities } from '../domain/opportunityService.js';
import { getServerEnv } from '../config/env.js';
import {
  ChatResponseAISchema,
  DiscoverAIEnrichmentSchema,
  InterviewFeedbackAISchema,
  PortfolioPolishAISchema,
} from '../ai/schemas.js';
import { wrapUntrustedBlock } from '../ai/sanitize.js';
import { runCachedGuardedAI } from './helpers.js';
import type { InterviewSession, UserProfile } from '../../shared/types.js';

export const DiscoverInputZ = z.object({
  likedSubjects: z.array(z.string()).default([]),
  dislikedSubjects: z.array(z.string()).default([]),
  interests: z.array(z.string()).default([]),
  hobbies: z.array(z.string()).default([]),
  naturalActivities: z.array(z.string()).default([]),
  strengths: z.array(z.string()).default([]),
  struggles: z.array(z.string()).default([]),
  workEnvironment: z.enum(['people_focused', 'independent', 'balanced']).default('balanced'),
  workStyles: z.array(z.string()).default([]),
  mobility: z.enum(['local_only', 'relocate_country', 'remote_or_global']).default('remote_or_global'),
  educationConstraint: z.string().default(''),
  financialConstraint: z.string().default(''),
  salaryExpectation: z.string().default(''),
  longTermGoals: z.string().default(''),
  learningStyle: z.string().default('Hands-on experiments'),
});

export async function handleDiscoverExplore(params: {
  repo: StorageRepository;
  userId: string;
  body: unknown;
}) {
  const parsed = DiscoverInputZ.safeParse(params.body);
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Invalid exploration inputs.' } };
  }
  const curated = getCuratedData();
  const prevList = await params.repo.listExplorations(params.userId);
  let result = buildDeterministicDiscoverResult({
    userId: params.userId,
    input: parsed.data,
    roles: curated.roles,
    previousResult: prevList[0],
  });

  const schema = {
    type: 'object',
    properties: {
      careerFamilies: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            name: { type: 'string' },
            whyFits: { type: 'string' },
            matchingSignals: { type: 'array', items: { type: 'string' } },
          },
          required: ['name', 'whyFits', 'matchingSignals'],
        },
      },
      inferredSkills: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            skillName: { type: 'string' },
            derivedFromHobbyOrActivity: { type: 'string' },
            rationale: { type: 'string' },
            suggestedCategory: { type: 'string', enum: ['technical', 'non_technical', 'domain'] },
          },
          required: ['skillName', 'derivedFromHobbyOrActivity', 'rationale', 'suggestedCategory'],
        },
      },
      roleRationales: {
        type: 'array',
        items: {
          type: 'object',
          properties: {
            roleId: { type: 'string' },
            whyItMayFit: { type: 'string' },
            supportingUserInputs: { type: 'array', items: { type: 'string' } },
            whatRemainsUncertain: { type: 'array', items: { type: 'string' } },
          },
          required: ['roleId', 'whyItMayFit', 'supportingUserInputs', 'whatRemainsUncertain'],
        },
      },
    },
    required: ['careerFamilies', 'inferredSkills', 'roleRationales'],
  };

  const aiRes = await runCachedGuardedAI({
    repo: params.repo,
    userId: params.userId,
    taskType: 'discover',
    cacheNamespace: 'discover_v1',
    cacheKeyInput: parsed.data,
    useFastModel: false,
    systemPrompt:
      'Explain why the candidate career families and specific roleIds may fit based strictly on the user inputs, explicitly state what remains uncertain, and suggest possible/inferred skills from hobbies (never verified). Never treat this as a personality quiz verdict.',
    userPrompt: `User reflection:\n${JSON.stringify(parsed.data)}\nCandidate roleIds to explain:\n${result.recommendations
      .map((r) => `- roleId="${r.roleId}" title="${r.roleTitle}"`)
      .join('\n')}`,
    schemaName: 'discover_exploration',
    jsonSchema: schema,
    zodSchema: DiscoverAIEnrichmentSchema,
  });

  if (aiRes.data && aiRes.meta.kind === 'ai') {
    const now = new Date().toISOString();
    const model = aiRes.meta.model;
    const rationaleById = new Map(aiRes.data.roleRationales.map((r) => [r.roleId, r]));
    result = {
      ...result,
      careerFamilies: aiRes.data.careerFamilies.length ? aiRes.data.careerFamilies : result.careerFamilies,
      inferredSkills:
        aiRes.data.inferredSkills.length > 0
          ? aiRes.data.inferredSkills.map((inf) => ({ ...inf, status: 'pending' as const }))
          : result.inferredSkills,
      recommendations: result.recommendations.map((rec) => {
        const aiRec = rationaleById.get(rec.roleId);
        if (!aiRec) return rec;
        return {
          ...rec,
          whyItMayFit: aiRec.whyItMayFit,
          supportingUserInputs: aiRec.supportingUserInputs,
          whatRemainsUncertain: aiRec.whatRemainsUncertain,
          provenance: { label: 'AI-generated suggestion', source: `Groq (${model})`, retrievedAt: now },
        };
      }),
      provenance: { label: 'AI-generated suggestion', source: `Groq (${model})`, retrievedAt: now },
    };
  }

  await params.repo.saveExploration(params.userId, result);
  return { status: 200, payload: { exploration: result, aiMeta: aiRes.meta } };
}

export async function handleStartAssessment(params: {
  repo: StorageRepository;
  userId: string;
  body: unknown;
}) {
  const schema = z.object({ roleId: z.string().min(1) });
  const parsed = schema.safeParse(params.body);
  if (!parsed.success) return { status: 400, payload: { error: 'Choose a valid role to assess.' } };

  const curated = getCuratedData();
  const role = curated.roles.find((r) => r.id === parsed.data.roleId || r.slug === parsed.data.roleId);
  if (!role) return { status: 404, payload: { error: 'Curated role not found.' } };

  const userSkills = await params.repo.listSkills(params.userId);
  const items = selectAdaptiveSessionItems({ role, bank: curated.assessmentItems, maxItems: 5 });

  return {
    status: 200,
    payload: {
      roleId: role.id,
      roleTitle: role.title,
      adaptiveRuleNote:
        'Deterministic adaptive rule: starts at Beginner (or Intermediate if verified evidence already exists). 2 consecutive correct answers step difficulty UP; 1 miss at Intermediate/Advanced steps DOWN.',
      items: items.map((i) => ({
        id: i.id,
        skillName: i.skillName,
        difficulty: i.difficulty,
        itemType: i.itemType,
        prompt: i.prompt,
        contextSnippet: i.contextSnippet,
        options: i.options,
        source: i.source,
      })),
      currentSkillsCount: userSkills.length,
    },
  };
}

export async function handleSubmitAssessment(params: {
  repo: StorageRepository;
  userId: string;
  body: unknown;
}) {
  const schema = z.object({
    roleId: z.string().min(1),
    submissions: z
      .array(
        z.object({
          itemId: z.string().min(1),
          answer: z.string(),
          confidenceRating: z.number().int().min(1).max(5).default(3),
        }),
      )
      .min(1),
  });
  const parsed = schema.safeParse(params.body);
  if (!parsed.success) return { status: 400, payload: { error: 'Invalid assessment submission.' } };

  const curated = getCuratedData();
  const role = curated.roles.find((r) => r.id === parsed.data.roleId || r.slug === parsed.data.roleId);
  if (!role) return { status: 404, payload: { error: 'Role not found.' } };

  const userSkills = await params.repo.listSkills(params.userId);
  const { attempt, skillUpdates } = gradeAssessmentSubmission({
    userId: params.userId,
    role,
    items: curated.assessmentItems,
    submissions: parsed.data.submissions,
    userSkills,
  });

  await params.repo.saveAssessmentAttempt(params.userId, attempt);

  // Persist upgraded 'assessed' skills + evidence records
  for (const upd of skillUpdates) {
    const saved = await params.repo.upsertSkill(params.userId, {
      name: upd.skillName,
      category: 'technical',
      level: upd.level,
      evidenceStatus: 'assessed',
      source: upd.summary,
      confidence: upd.confidence,
    });
    await params.repo.addSkillEvidence(params.userId, {
      skillId: saved.id,
      evidenceType: 'assessment',
      summary: upd.summary,
      confidence: upd.confidence,
    });
  }

  // Recompute latest gap analysis if one exists so Target Lab & Dashboard stay immediately synchronized
  const jdList = await params.repo.listJDAnalyses(params.userId);
  if (jdList.length > 0) {
    const latestJd = jdList[0];
    const refreshedSkills = await params.repo.listSkills(params.userId);
    const updatedGap = computeGapAnalysis({
      userId: params.userId,
      targetGoalId: latestJd.targetGoalId,
      jdAnalysis: latestJd,
      userSkills: refreshedSkills,
    });
    await params.repo.saveGapAnalysis(params.userId, updatedGap);
  }

  return { status: 200, payload: { attempt } };
}

export async function handleCreatePortfolioItem(params: {
  repo: StorageRepository;
  userId: string;
  body: unknown;
}) {
  const schema = z.object({
    title: z.string().min(3).max(140),
    targetRoleTitle: z.string().max(120).optional(),
    problemStatement: z.string().min(10).max(500),
    toolsUsed: z.array(z.string().max(60)).min(1),
    userContribution: z.string().min(10).max(500),
    implementationSummary: z.string().min(10).max(800),
    resultsAndValidation: z.string().min(5).max(500),
    evidenceLinks: z.array(z.string().max(500)).default([]),
    skillsDemonstrated: z.array(z.string().max(80)).min(1),
    roleRelevance: z.string().max(400).default(''),
    improvementAreas: z.string().max(400).default(''),
    requestAIPolish: z.boolean().default(false),
  });
  const parsed = schema.safeParse(params.body);
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Please complete all factual project contribution fields.' } };
  }

  const d = parsed.data;
  let aiPolishedSummary: string | undefined;
  let roleRelevance = d.roleRelevance;
  let provenance = {
    label: 'Rule-based (no AI)' as const,
    source: 'User-entered factual project evidence',
    retrievedAt: new Date().toISOString(),
  };

  if (d.requestAIPolish) {
    const polishSchema = {
      type: 'object',
      properties: {
        polishedSummary: { type: 'string' },
        roleRelevanceStatement: { type: 'string' },
        honestyCheckNote: { type: 'string' },
      },
      required: ['polishedSummary', 'roleRelevanceStatement', 'honestyCheckNote'],
    };

    const aiRes = await runCachedGuardedAI({
      repo: params.repo,
      userId: params.userId,
      taskType: 'portfolioPolish',
      cacheNamespace: 'portfolio_polish_v1',
      cacheKeyInput: { title: d.title, contrib: d.userContribution, results: d.resultsAndValidation, role: d.targetRoleTitle || '' },
      useFastModel: true,
      systemPrompt:
        'Polish the user project description using STRICTLY the facts provided. NEVER invent metrics, users, revenue, certificates, or unstated contributions.',
      userPrompt: `Target role: ${d.targetRoleTitle || 'General'}\nTitle: ${d.title}\nContribution: ${d.userContribution}\nImplementation: ${d.implementationSummary}\nObserved Results: ${d.resultsAndValidation}`,
      schemaName: 'portfolio_polish',
      jsonSchema: polishSchema,
      zodSchema: PortfolioPolishAISchema,
    });

    if (aiRes.data && aiRes.meta.kind === 'ai') {
      aiPolishedSummary = aiRes.data.polishedSummary;
      if (!roleRelevance) roleRelevance = aiRes.data.roleRelevanceStatement;
      provenance = {
        label: 'AI-generated suggestion' as unknown as 'Rule-based (no AI)',
        source: `Groq (${aiRes.meta.model}) wording from user facts`,
        retrievedAt: new Date().toISOString(),
      };
    }
  }

  const item = await params.repo.createPortfolioItem(params.userId, {
    title: d.title,
    targetRoleTitle: d.targetRoleTitle,
    problemStatement: d.problemStatement,
    toolsUsed: d.toolsUsed,
    userContribution: d.userContribution,
    implementationSummary: d.implementationSummary,
    resultsAndValidation: d.resultsAndValidation,
    evidenceLinks: d.evidenceLinks,
    skillsDemonstrated: d.skillsDemonstrated,
    roleRelevance: roleRelevance || `Demonstrates ${d.skillsDemonstrated.join(', ')} through hands-on execution.`,
    improvementAreas: d.improvementAreas || 'Document automated tests and trade-offs clearly.',
    aiPolishedSummary,
    provenance,
  });

  // Upgrade demonstrated skills to 'project_supported'
  for (const skName of d.skillsDemonstrated) {
    const saved = await params.repo.upsertSkill(params.userId, {
      name: skName,
      category: 'technical',
      level: 'intermediate',
      evidenceStatus: 'project_supported',
      source: `Portfolio project: ${d.title}`,
      confidence: 0.85,
    });
    await params.repo.addSkillEvidence(params.userId, {
      skillId: saved.id,
      evidenceType: 'project',
      summary: `${d.title}: ${d.resultsAndValidation}`,
      referenceUrl: d.evidenceLinks[0],
      confidence: 0.85,
    });
  }

  return { status: 201, payload: { item } };
}

export async function handleGenerateInterview(params: {
  repo: StorageRepository;
  userId: string;
  body: unknown;
}) {
  const schema = z.object({
    targetGoalId: z.string().optional(),
    roleTitle: z.string().min(2).max(120).optional(),
    companyName: z.string().max(120).optional(),
  });
  const parsed = schema.safeParse(params.body || {});
  if (!parsed.success) return { status: 400, payload: { error: 'Invalid interview prep parameters.' } };

  const goals = await params.repo.listTargetGoals(params.userId);
  const goal = (parsed.data.targetGoalId && goals.find((g) => g.id === parsed.data.targetGoalId)) || goals[0];
  const jds = await params.repo.listJDAnalyses(params.userId);
  const jd = jds.find((j) => j.targetGoalId === goal?.id) || jds[0];
  const portfolio = await params.repo.listPortfolioItems(params.userId);

  const roleTitle = parsed.data.roleTitle || goal?.roleTitle || 'Software / Technical Role';
  const companyName = parsed.data.companyName || goal?.companyName;
  const topReqs = jd?.requirements.slice(0, 4).map((r) => r.skillName) || ['Problem Solving', 'Core Fundamentals'];
  const firstProj = portfolio[0]?.title;

  const session: InterviewSession = {
    id: crypto.randomUUID(),
    userId: params.userId,
    targetGoalId: goal?.id,
    roleTitle,
    companyName,
    disclaimer:
      'Practice questions for this role — synthesized from your target requirements and portfolio. PATHFINDER never claims to know real or confidential company interview questions.',
    questions: [
      {
        id: crypto.randomUUID(),
        category: 'technical',
        question: `Walk through how you applied (or would design) ${topReqs[0]} in a real system for ${roleTitle}. What failure mode did you verify first?`,
        tiedRequirement: topReqs[0],
        whatGoodLooksLike: 'Explains architecture clearly, states a concrete edge case or validation check, and mentions trade-offs honestly.',
      },
      {
        id: crypto.randomUUID(),
        category: 'situational',
        question: `Suppose you spot a gap in ${topReqs[1] || 'system reliability'} right before a release deadline. How do you document the risk, communicate with stakeholders, and decide next steps?`,
        tiedRequirement: topReqs[1] || 'Risk & Reliability',
        whatGoodLooksLike: 'Quantifies impact, avoids hiding uncertainty, proposes immediate containment + follow-up remediation.',
      },
      {
        id: crypto.randomUUID(),
        category: 'behavioral',
        question: firstProj
          ? `Tell me about your exact individual contribution in "${firstProj}", one mistake or surprise you encountered, and what you would improve next.`
          : `Describe a technical or analytical challenge you worked through independently or on a team, focusing on your specific contribution and what evidence proved it worked.`,
        tiedRequirement: 'Ownership & Communication',
        whatGoodLooksLike: 'Uses clear STAR structure (Situation, Task, Your Action, Measurable/Observed Result) without exaggerating.',
      },
    ],
    provenance: {
      label: 'Rule-based (no AI)',
      source: 'PATHFINDER JD-linked practice prompt builder',
      retrievedAt: new Date().toISOString(),
    },
    createdAt: new Date().toISOString(),
  };

  await params.repo.saveInterviewSession(params.userId, session);
  return { status: 201, payload: { session } };
}

export async function handleInterviewFeedback(params: {
  repo: StorageRepository;
  userId: string;
  sessionId: string;
  body: unknown;
}) {
  const schema = z.object({
    questionId: z.string().min(1),
    answerText: z.string().min(15).max(3000),
  });
  const parsed = schema.safeParse(params.body);
  if (!parsed.success) {
    return { status: 400, payload: { error: 'Please write at least 15 characters for your practice answer.' } };
  }

  const sessions = await params.repo.listInterviewSessions(params.userId);
  const session = sessions.find((s) => s.id === params.sessionId);
  if (!session) return { status: 404, payload: { error: 'Interview session not found.' } };

  const q = session.questions.find((item) => item.id === parsed.data.questionId);
  if (!q) return { status: 404, payload: { error: 'Question not found.' } };

  const fbSchema = {
    type: 'object',
    properties: {
      strengths: { type: 'array', items: { type: 'string' } },
      missingPoints: { type: 'array', items: { type: 'string' } },
      improvedStructureTip: { type: 'string' },
    },
    required: ['strengths', 'missingPoints', 'improvedStructureTip'],
  };

  const aiRes = await runCachedGuardedAI({
    repo: params.repo,
    userId: params.userId,
    taskType: 'interviewFeedback',
    cacheNamespace: 'interview_fb_v1',
    cacheKeyInput: { q: q.question, ans: parsed.data.answerText },
    useFastModel: true,
    systemPrompt:
      'Give constructive, honest mock interview feedback tied to the question and target requirement. Be encouraging yet specific about missing concrete examples or validation details.',
    userPrompt: `Role: ${session.roleTitle}\nQuestion (${q.category}): ${q.question}\nWhat good looks like: ${q.whatGoodLooksLike}\n${wrapUntrustedBlock('candidate_answer', parsed.data.answerText, 2500)}`,
    schemaName: 'interview_feedback',
    jsonSchema: fbSchema,
    zodSchema: InterviewFeedbackAISchema,
  });

  const now = new Date().toISOString();
  if (aiRes.data && aiRes.meta.kind === 'ai') {
    q.feedback = {
      ...aiRes.data,
      provenance: { label: 'AI-generated suggestion', source: `Groq (${aiRes.meta.model})`, retrievedAt: now },
    };
  } else {
    const words = parsed.data.answerText.trim().split(/\s+/).length;
    const hasExample = /because|example|built|tested|measured|fixed|when/i.test(parsed.data.answerText);
    q.feedback = {
      strengths: [
        words >= 35
          ? `Substantive response (${words} words) addressing ${q.tiedRequirement}.`
          : `Concise start (${words} words) touching on ${q.tiedRequirement}.`,
      ],
      missingPoints: [
        hasExample
          ? 'Verify you named one concrete validation check, trade-off, or measurable outcome.'
          : 'Add one specific example from your coursework or project showing what you built/tested.',
      ],
      improvedStructureTip:
        'Try a 4-part structure: (1) Context & constraint, (2) Your specific action, (3) Edge case or trade-off handled, (4) Observed result.',
      provenance: { label: 'Rule-based (no AI)', source: 'PATHFINDER rubric evaluator', retrievedAt: now },
    };
  }

  q.userDraftAnswer = parsed.data.answerText;
  await params.repo.updateInterviewSession(params.userId, session);
  return { status: 200, payload: { session, question: q, aiMeta: aiRes.meta } };
}

export async function handleChatMessage(params: {
  repo: StorageRepository;
  userId: string;
  profile: UserProfile;
  body: unknown;
}) {
  const schema = z.object({ message: z.string().min(1).max(2000) });
  const parsed = schema.safeParse(params.body);
  if (!parsed.success) return { status: 400, payload: { error: 'Please enter a message.' } };

  const thread = await params.repo.getOrCreateChatThread(params.userId);
  const userMsg = await params.repo.appendChatMessage(params.userId, thread.threadId, {
    threadId: thread.threadId,
    role: 'user',
    content: parsed.data.message.trim(),
  });

  // Build COMPACT retrieved context (never send email or full DB dump!)
  const goals = await params.repo.listTargetGoals(params.userId);
  const latestGoal = goals[0];
  const gaps = await params.repo.listGapAnalyses(params.userId);
  const latestGap = gaps.find((g) => g.targetGoalId === latestGoal?.id) || gaps[0];
  const roadmap = await params.repo.getLatestRoadmap(params.userId);
  const skills = await params.repo.listSkills(params.userId);
  const portfolio = await params.repo.listPortfolioItems(params.userId);

  const openTasks = roadmap
    ? roadmap.stages.flatMap((s) => s.tasks).filter((t) => t.status !== 'done' && t.status !== 'skipped')
    : [];
  const nextWeekNum = openTasks[0]?.weekNumber || 1;
  const thisWeekTasks = openTasks.filter((t) => t.weekNumber === nextWeekNum).slice(0, 4);

  const contextFieldsUsed: string[] = ['Profile stage & weekly hours'];
  if (latestGoal) contextFieldsUsed.push(`Target: ${latestGoal.roleTitle}`);
  if (latestGap) contextFieldsUsed.push(`Evidence coverage (${latestGap.coverageSummary.verifiedEvidenceCount}/${latestGap.coverageSummary.totalRequirements})`);
  if (roadmap) contextFieldsUsed.push(`Active roadmap (Week ${nextWeekNum} tasks)`);
  if (portfolio.length > 0) contextFieldsUsed.push(`Portfolio (${portfolio.length} item(s))`);

  const compactContext = [
    `Journey: ${params.profile.journeyMode}, Stage: ${params.profile.stageLabel}, Weekly Hours: ${params.profile.weeklyHours}h, Budget: ${params.profile.budgetPreference}, Constraints: ${params.profile.constraints || 'none noted'}`,
    latestGoal ? `Primary Target: ${latestGoal.roleTitle}${latestGoal.companyName ? ` @ ${latestGoal.companyName}` : ''}` : 'Primary Target: NOT SET',
    latestGap
      ? `Evidence Summary: ${latestGap.coverageSummary.verifiedEvidenceCount} verified / ${latestGap.coverageSummary.totalRequirements} total; Top gaps: ${latestGap.gaps.slice(0, 4).join(', ') || 'None'}; Missing evidence: ${latestGap.missingEvidence.slice(0, 3).join(', ') || 'None'}`
      : 'Gap Analysis: NOT RUN YET',
    skills.length > 0
      ? `Skills: ${skills.slice(0, 10).map((s) => `${s.name}[${s.evidenceStatus},${s.level}]`).join(', ')}`
      : 'Skills: NONE RECORDED',
    roadmap
      ? `Active Roadmap (${roadmap.roleTitle}, ${roadmap.weeklyHours}h/wk): Current Week ${nextWeekNum} tasks -> ${thisWeekTasks.map((t) => `"${t.title}" (${t.estimatedHours}h, status=${t.status})`).join('; ') || 'All tasks completed!'}`
      : 'Active Roadmap: NOT GENERATED YET',
    portfolio.length > 0 ? `Portfolio items: ${portfolio.slice(0, 3).map((p) => p.title).join(', ')}` : 'Portfolio: NONE YET',
    thread.summary ? `Earlier thread summary: ${thread.summary}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const recentMsgs = thread.messages.slice(-6).map((m) => `${m.role}: ${m.content}`).join('\n');

  const chatSchema = {
    type: 'object',
    properties: {
      reply: { type: 'string' },
      referencedContextFields: { type: 'array', items: { type: 'string' } },
      missingInfoRequest: { type: 'string' },
    },
    required: ['reply', 'referencedContextFields'],
  };

  const aiRes = await runCachedGuardedAI({
    repo: params.repo,
    userId: params.userId,
    taskType: 'chat',
    cacheNamespace: 'chat_reply_v1',
    cacheKeyInput: { msg: parsed.data.message.trim(), ctx: compactContext, recent: recentMsgs },
    useFastModel: false,
    systemPrompt:
      'You are PATHFINDER Career Coach. Answer strictly using the compact user context provided. When asked what to work on this week, cite their exact active roadmap tasks and hours. If required context is missing (e.g., no target goal or no roadmap), honestly say "I don\'t have that information yet" and offer the exact next step to add it. Never invent scores, jobs, or hidden company data.',
    userPrompt: `USER CONTEXT:\n${compactContext}\n\nRECENT MESSAGES:\n${recentMsgs || '(first message)'}\n\nCURRENT MESSAGE:\n${wrapUntrustedBlock('user_message', parsed.data.message, 1500)}`,
    schemaName: 'chat_reply',
    jsonSchema: chatSchema,
    zodSchema: ChatResponseAISchema,
  });

  let replyText = '';
  let provenance = {
    label: 'Rule-based (no AI)' as const,
    source: 'PATHFINDER context-grounded coach fallback',
    retrievedAt: new Date().toISOString(),
  };

  if (aiRes.data && aiRes.meta.kind === 'ai') {
    replyText = aiRes.data.reply;
    if (aiRes.data.missingInfoRequest) {
      replyText += `\n\nNext info helpful to share: ${aiRes.data.missingInfoRequest}`;
    }
    provenance = {
      label: 'AI-generated suggestion' as unknown as 'Rule-based (no AI)',
      source: `Groq (${aiRes.meta.model})`,
      retrievedAt: new Date().toISOString(),
    };
  } else {
    // Deterministic grounded response reading real DB state!
    const qLower = parsed.data.message.toLowerCase();
    if (qLower.includes('this week') || qLower.includes('work on') || qLower.includes('next')) {
      if (roadmap && thisWeekTasks.length > 0) {
        replyText = `Based on your active **${roadmap.roleTitle}** roadmap (${roadmap.weeklyHours}h/week budget), here are your Week ${nextWeekNum} tasks:\n${thisWeekTasks
          .map((t) => `• **${t.title}** (~${t.estimatedHours}h) — ${t.whyThisTask}`)
          .join('\n')}`;
      } else if (!latestGoal) {
        replyText =
          "I don't have that information yet because you haven't set a target role or generated a roadmap. Visit **Target Lab** to analyze a role or paste a JD, then generate your personalized roadmap.";
      } else {
        replyText = `Your target is **${latestGoal.roleTitle}**, but you don't have an active roadmap generated yet. Open **Roadmap** to schedule tasks around your ${params.profile.weeklyHours}h/week availability.`;
      }
    } else if (qLower.includes('gap') || qLower.includes('missing')) {
      if (latestGap) {
        replyText = `For **${latestGoal?.roleTitle}**, ${latestGap.coverageSummary.verifiedEvidenceCount} of ${latestGap.coverageSummary.totalRequirements} requirements have verified evidence. Top gaps to address: ${latestGap.gaps.slice(0, 4).join(', ') || 'None'}. Unverified/missing evidence: ${latestGap.missingEvidence.slice(0, 3).join('; ') || 'None'}.`;
      } else {
        replyText = "I don't have a gap analysis saved for you yet. Run **Target Lab** with your target role or pasted JD to see exact requirement gaps.";
      }
    } else {
      replyText = latestGoal
        ? `Grounded in your profile (${params.profile.stageLabel}, ${params.profile.weeklyHours}h/week) and target **${latestGoal.roleTitle}**: ${
            thisWeekTasks.length > 0
              ? `focus next on "${thisWeekTasks[0].title}" (~${thisWeekTasks[0].estimatedHours}h).`
              : 'generate or update your Roadmap in the Roadmap tab to schedule weekly tasks.'
          }`
        : `I see your profile (${params.profile.stageLabel}, ${params.profile.weeklyHours}h/week), and I don't have a target role or exploration saved yet. Head to **${params.profile.journeyMode === 'discover' ? 'Discover' : 'Target Lab'}** so we can ground your next steps in real data.`;
    }
  }

  const assistantMsg = await params.repo.appendChatMessage(params.userId, thread.threadId, {
    threadId: thread.threadId,
    role: 'assistant',
    content: replyText,
    contextUsed: contextFieldsUsed,
    provenance,
  });

  // Maintain rolling deterministic summary if > 10 messages so token context stays lean
  const updatedCount = thread.messages.length + 2;
  if (updatedCount - thread.summarizedMessageCount >= 8) {
    const rolling = `Goal=${latestGoal?.roleTitle || 'Unset'}; Gaps=${latestGap?.gaps.slice(0, 3).join(',') || 'None'}; Discussed=${updatedCount} turns.`;
    await params.repo.updateChatSummary(params.userId, thread.threadId, rolling, updatedCount);
  }

  return {
    status: 200,
    payload: {
      userMessage: userMsg,
      assistantMessage: assistantMsg,
      aiMeta: aiRes.meta,
    },
  };
}

export async function handleListOpportunities(params: { repo: StorageRepository; userId: string }) {
  const env = getServerEnv();
  const curated = getCuratedData();
  const cached = await params.repo.listCachedOpportunities();
  const userSkills = await params.repo.listSkills(params.userId);
  const goals = await params.repo.listTargetGoals(params.userId);
  const targetTitle = goals[0]?.roleTitle;

  const { items, liveStatusNote } = await fetchCachedOrLiveOpportunities({
    enableLive: env.enableLiveOpportunities,
    cachedRows: cached,
    saveOpportunities: (fresh) => {
      void params.repo.saveCachedOpportunities(fresh);
    },
    curatedPortals: curated.opportunityPortals,
  });

  return {
    status: 200,
    payload: {
      liveStatusNote,
      items: items.map((item) => annotateOpportunityMatch(item, userSkills, targetTitle)),
    },
  };
}
