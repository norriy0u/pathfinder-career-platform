import crypto from 'node:crypto';
import { createClient } from '@supabase/supabase-js';
import { getServerEnv, resolveActiveStorageMode } from '../config/env.js';
import { buildDeterministicDiscoverResult } from '../domain/discoverEngine.js';
import {
  buildDeterministicJDAnalysis,
  buildDeterministicProjectRecommendations,
  computeGapAnalysis,
} from '../domain/gapEngine.js';
import { buildDeterministicRoadmap } from '../domain/roadmapEngine.js';
import { getCuratedData } from './dataLoader.js';
import { SqliteRepository } from './sqliteRepository.js';
import { SupabaseRepository } from './supabaseRepository.js';
import type { StorageRepository } from './types.js';

let singletonSqlite: SqliteRepository | null = null;

export function getLocalSqliteRepo(): SqliteRepository {
  if (!singletonSqlite) {
    singletonSqlite = new SqliteRepository();
  }
  return singletonSqlite;
}

export function getRepositoryForUser(userAccessToken?: string): StorageRepository {
  const env = getServerEnv();
  const mode = resolveActiveStorageMode(env);
  if (mode === 'supabase') {
    return new SupabaseRepository({
      supabaseUrl: env.supabaseUrl,
      supabaseAnonKey: env.supabaseAnonKey,
      serviceRoleKey: env.supabaseServiceRoleKey,
      userAccessToken,
    });
  }
  return getLocalSqliteRepo();
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(hash, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

export function signLocalSessionToken(payload: { userId: string; email: string; isDemoAccount: boolean }): string {
  const env = getServerEnv();
  const exp = Date.now() + 7 * 24 * 60 * 60 * 1000;
  const body = Buffer.from(JSON.stringify({ ...payload, exp })).toString('base64url');
  const sig = crypto.createHmac('sha256', env.sessionSecret).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifyLocalSessionToken(
  token: string,
): { userId: string; email: string; isDemoAccount: boolean } | null {
  const env = getServerEnv();
  const [body, sig] = token.split('.');
  if (!body || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', env.sessionSecret).update(body).digest('base64url');
  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as {
      userId: string;
      email: string;
      isDemoAccount: boolean;
      exp: number;
    };
    if (!parsed.userId || parsed.exp < Date.now()) return null;
    return { userId: parsed.userId, email: parsed.email, isDemoAccount: Boolean(parsed.isDemoAccount) };
  } catch {
    return null;
  }
}

export async function resolveAuthFromRequest(
  authHeader: string | undefined,
): Promise<{ userId: string; email: string; isDemoAccount: boolean; accessToken?: string } | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  if (!token) return null;

  const env = getServerEnv();
  const mode = resolveActiveStorageMode(env);

  if (mode === 'supabase') {
    // Allow signed local demo token even in Supabase mode if user uses Sample Persona without email signup
    const maybeLocalDemo = verifyLocalSessionToken(token);
    if (maybeLocalDemo && maybeLocalDemo.isDemoAccount) {
      return maybeLocalDemo;
    }

    const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) return null;
    return {
      userId: data.user.id,
      email: data.user.email || '',
      isDemoAccount: false,
      accessToken: token,
    };
  }

  const verified = verifyLocalSessionToken(token);
  return verified ? { ...verified, accessToken: token } : null;
}

/**
 * Seeds or fetches a clearly labelled Sample Persona account so evaluators can
 * explore every feature end-to-end without signing up first.
 */
export async function provisionSamplePersona(
  variant: 'advance' | 'discover',
  fixedUserId?: string,
): Promise<{
  token: string;
  userId: string;
  email: string;
}> {
  const repo = getLocalSqliteRepo();
  const curated = getCuratedData();
  const persona = variant === 'advance' ? curated.samplePersonas.advancePersona : curated.samplePersonas.discoverPersona;

  const existingAuth = await repo.getLocalAuthByEmail(persona.email);
  if (existingAuth) {
    const token = signLocalSessionToken({
      userId: existingAuth.userId,
      email: existingAuth.email,
      isDemoAccount: true,
    });
    return { token, userId: existingAuth.userId, email: existingAuth.email };
  }

  const profile = await repo.createLocalUser({
    userId: fixedUserId,
    email: persona.email,
    passwordHash: hashPassword(crypto.randomBytes(16).toString('hex')),
    fullName: persona.fullName,
    journeyMode: persona.journeyMode,
    isDemoAccount: true,
  });

  await repo.updateProfile(profile.id, {
    stageLabel: persona.stageLabel,
    location: persona.location,
    bio: persona.bio,
    hobbies: persona.hobbies,
    interests: persona.interests,
    learningPreferences: persona.learningPreferences,
    weeklyHours: persona.weeklyHours,
    budgetPreference: persona.budgetPreference,
    timelineWeeks: persona.timelineWeeks,
    constraints: persona.constraints,
    longTermGoal: persona.longTermGoal,
    onboardingStep: 4,
    onboardingCompleted: true,
  });

  if (variant === 'advance') {
    const adv = curated.samplePersonas.advancePersona;
    for (const ed of adv.education) {
      await repo.addEducation(profile.id, ed);
    }
    for (const sk of adv.skills) {
      const savedSk = await repo.upsertSkill(profile.id, sk);
      await repo.addSkillEvidence(profile.id, {
        skillId: savedSk.id,
        evidenceType: sk.evidenceStatus === 'inferred' ? 'hobby_inference' : sk.evidenceStatus === 'assessed' ? 'assessment' : 'self_report',
        summary: sk.source,
        confidence: sk.confidence,
      });
    }

    const userSkills = await repo.listSkills(profile.id);
    const matchedRole = curated.roles.find((r) => r.id === adv.sampleTargetGoal.roleId);
    const goal = await repo.createTargetGoal(profile.id, {
      roleId: adv.sampleTargetGoal.roleId,
      roleTitle: adv.sampleTargetGoal.roleTitle,
      companyName: adv.sampleTargetGoal.companyName,
      industry: adv.sampleTargetGoal.industry,
      inputType: 'pasted_jd',
      rawJdText: adv.sampleTargetGoal.rawJdText,
      isPrimary: true,
    });

    const jdAnalysis = buildDeterministicJDAnalysis({
      userId: profile.id,
      targetGoalId: goal.id,
      roleTitle: adv.sampleTargetGoal.roleTitle,
      companyName: adv.sampleTargetGoal.companyName,
      rawJdText: adv.sampleTargetGoal.rawJdText,
      matchedRole,
      reasonNote: 'Pre-seeded Sample Persona baseline (re-run Target Lab anytime with AI)',
    });
    await repo.saveJDAnalysis(profile.id, 'sample-persona-jd', jdAnalysis);

    const gapAnalysis = computeGapAnalysis({
      userId: profile.id,
      targetGoalId: goal.id,
      jdAnalysis,
      userSkills,
    });
    await repo.saveGapAnalysis(profile.id, gapAnalysis);

    const projects = buildDeterministicProjectRecommendations({
      userId: profile.id,
      targetGoalId: goal.id,
      roleTitle: adv.sampleTargetGoal.roleTitle,
      companyName: adv.sampleTargetGoal.companyName,
      matchedRoleId: matchedRole?.id,
      gapAnalysis,
      templates: curated.projectTemplates,
      researchSources: curated.researchSources,
      weeklyHours: adv.weeklyHours,
    });
    await repo.saveProjectRecommendations(profile.id, goal.id, projects);

    const updatedProfile = (await repo.getProfile(profile.id))!;
    const roadmap = buildDeterministicRoadmap({
      userId: profile.id,
      targetGoalId: goal.id,
      roleTitle: adv.sampleTargetGoal.roleTitle,
      profile: updatedProfile,
      gapAnalysis,
      userSkills,
      matchedRole,
      resources: curated.resources,
    });
    await repo.saveRoadmap(profile.id, roadmap);

    await repo.createPortfolioItem(profile.id, {
      title: 'Campus Event Registration API (Sample Project)',
      targetRoleTitle: adv.sampleTargetGoal.roleTitle,
      problemStatement: 'Campus clubs managed RSVPs via messy spreadsheets causing duplicate seat bookings.',
      toolsUsed: ['Node.js', 'PostgreSQL', 'REST APIs', 'Git'],
      userContribution: 'Designed the SQLite/Postgres booking schema and wrote input validation endpoints.',
      implementationSummary: 'Implemented idempotent registration endpoint with basic unit tests.',
      resultsAndValidation: 'Handled 180 student signups during technical fest without duplicate seat entries.',
      evidenceLinks: [],
      skillsDemonstrated: ['REST APIs', 'SQL'],
      roleRelevance: 'Demonstrates foundational API & validation literacy relevant to reviewing engineering controls.',
      improvementAreas: 'Add structured security audit logging and automated rate-limiting tests.',
    });
  } else {
    const discInput = {
      likedSubjects: ['Biology', 'Computer Basics', 'Visual Communication'],
      dislikedSubjects: ['Rote Memorization'],
      interests: ['Public health', 'Human behavior', 'Clean visual explanations'],
      hobbies: ['Editing school science newsletters', 'Helping organize community health camps', 'Logic puzzles'],
      naturalActivities: ['Explaining complex topics clearly', 'Organizing event schedules'],
      strengths: ['Analytical puzzles', 'Written clarity'],
      struggles: ['Unstructured open-ended exams'],
      workEnvironment: 'balanced' as const,
      workStyles: ['analytical', 'creative', 'research'],
      mobility: 'relocate_country' as const,
      educationConstraint: 'Deciding UG elective / specialization',
      financialConstraint: 'Needs ₹0 free learning resources first',
      salaryExpectation: 'Stable entry-level growth',
      longTermGoals: 'Blend analytical problem-solving with human impact',
      learningStyle: 'Small visual experiments',
    };
    const exploration = buildDeterministicDiscoverResult({
      userId: profile.id,
      input: discInput,
      roles: curated.roles,
    });
    await repo.saveExploration(profile.id, exploration);
  }

  const token = signLocalSessionToken({
    userId: profile.id,
    email: profile.email,
    isDemoAccount: true,
  });
  return { token, userId: profile.id, email: profile.email };
}
