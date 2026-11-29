import { z } from 'zod';
import { getAIConfig } from './config/ai.js';
import { getServerEnv, resolveActiveStorageMode } from './config/env.js';
import { getCuratedData } from './db/dataLoader.js';
import {
  getLocalSqliteRepo,
  getRepositoryForUser,
  hashPassword,
  provisionSamplePersona,
  resolveAuthFromRequest,
  signLocalSessionToken,
  verifyPassword,
} from './db/index.js';
import { buildSecurityHeaders } from './security/headers.js';
import { getQuotaStatus, verifyTurnstileIfConfigured } from './routes/helpers.js';
import {
  handleFetchJobUrl,
  handleGenerateOrReplanRoadmap,
  handleTargetLabAnalyze,
} from './routes/targetLabAndRoadmap.js';
import {
  handleChatMessage,
  handleCreatePortfolioItem,
  handleDiscoverExplore,
  handleGenerateInterview,
  handleInterviewFeedback,
  handleListOpportunities,
  handleStartAssessment,
  handleSubmitAssessment,
} from './routes/features.js';
import { createClient } from '@supabase/supabase-js';

export interface AppHttpRequest {
  method: string;
  pathname: string;
  headers: Record<string, string | undefined>;
  body: unknown;
}

export interface AppHttpResponse {
  status: number;
  headers: Record<string, string>;
  body: unknown;
}

function logEvent(event: string, meta: Record<string, string | number | boolean>): void {
  // Structured non-PII, secret-free server telemetry
  if (process.env.NODE_ENV !== 'test') {
    console.info(JSON.stringify({ ts: new Date().toISOString(), event, ...meta }));
  }
}

export async function handleApiRequest(req: AppHttpRequest): Promise<AppHttpResponse> {
  const secHeaders = buildSecurityHeaders(req.headers.origin);
  const headers = { 'Content-Type': 'application/json', ...secHeaders };

  if (req.method === 'OPTIONS') {
    return { status: 204, headers, body: null };
  }

  const path = req.pathname.replace(/\/+$/, '') || '/';
  const env = getServerEnv();
  const aiCfg = getAIConfig();
  const storageMode = resolveActiveStorageMode(env);

  try {
    // 1. Health & Public Catalog
    if (req.method === 'GET' && path === '/api/health') {
      let dbOk = true;
      if (storageMode === 'supabase') {
        try {
          const client = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });
          const { error } = await client.from('roles').select('id').limit(1);
          dbOk = !error;
        } catch {
          dbOk = false;
        }
      }
      return {
        status: 200,
        headers,
        body: {
          status: 'ok',
          storageMode,
          dbReachable: dbOk,
          aiEnabled: aiCfg.enabled,
          provider: aiCfg.provider,
          models: { primary: aiCfg.modelPrimary, fast: aiCfg.modelFast },
          timestamp: new Date().toISOString(),
        },
      };
    }

    if (req.method === 'GET' && path === '/api/roles') {
      const curated = getCuratedData();
      return {
        status: 200,
        headers,
        body: {
          roles: curated.roles,
          resources: curated.resources,
          researchSources: curated.researchSources,
        },
      };
    }

    // 2. Authentication (Local SQLite or Supabase Auth + Sample Persona)
    if (req.method === 'POST' && path === '/api/auth/demo') {
      const schema = z.object({ variant: z.enum(['advance', 'discover']).default('advance') });
      const parsed = schema.safeParse(req.body || {});
      const variant = parsed.success ? parsed.data.variant : 'advance';
      const demo = await provisionSamplePersona(variant);
      const repo = getLocalSqliteRepo();
      const profile = await repo.getProfile(demo.userId);
      logEvent('auth_demo', { variant });
      return { status: 200, headers, body: { token: demo.token, profile } };
    }

    if (req.method === 'POST' && path === '/api/auth/signup') {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(6).max(128),
        fullName: z.string().min(1).max(100),
        journeyMode: z.enum(['discover', 'advance']).default('advance'),
        turnstileToken: z.string().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) {
        return { status: 400, headers, body: { error: 'Enter a valid email, name, and password (6+ chars).' } };
      }

      const humanOk = await verifyTurnstileIfConfigured(parsed.data.turnstileToken);
      if (!humanOk) {
        return { status: 403, headers, body: { error: 'Bot verification failed. Please retry.' } };
      }

      if (storageMode === 'supabase') {
        const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });
        const { data, error } = await supabase.auth.signUp({
          email: parsed.data.email,
          password: parsed.data.password,
          options: { data: { full_name: parsed.data.fullName, journey_mode: parsed.data.journeyMode } },
        });
        if (error || !data.user) {
          return { status: 400, headers, body: { error: error?.message || 'Signup failed.' } };
        }
        const token = data.session?.access_token;
        if (!token) {
          return {
            status: 200,
            headers,
            body: {
              requiresEmailConfirmation: true,
              message: 'Account created! Check your email to confirm before signing in.',
            },
          };
        }
        const repo = getRepositoryForUser(token);
        const profile = await repo.ensureProfile({
          userId: data.user.id,
          email: parsed.data.email,
          fullName: parsed.data.fullName,
          journeyMode: parsed.data.journeyMode,
        });
        return { status: 201, headers, body: { token, profile } };
      }

      const repo = getLocalSqliteRepo();
      const existing = await repo.getLocalAuthByEmail(parsed.data.email);
      if (existing) {
        return { status: 409, headers, body: { error: 'An account with this email already exists.' } };
      }
      const profile = await repo.createLocalUser({
        email: parsed.data.email,
        passwordHash: hashPassword(parsed.data.password),
        fullName: parsed.data.fullName,
        journeyMode: parsed.data.journeyMode,
      });
      const token = signLocalSessionToken({
        userId: profile.id,
        email: profile.email,
        isDemoAccount: false,
      });
      logEvent('auth_signup', { mode: 'local_sqlite' });
      return { status: 201, headers, body: { token, profile } };
    }

    if (req.method === 'POST' && path === '/api/auth/login') {
      const schema = z.object({
        email: z.string().email(),
        password: z.string().min(1),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Valid email and password required.' } };

      if (storageMode === 'supabase') {
        const supabase = createClient(env.supabaseUrl, env.supabaseAnonKey, { auth: { persistSession: false } });
        const { data, error } = await supabase.auth.signInWithPassword({
          email: parsed.data.email,
          password: parsed.data.password,
        });
        if (error || !data.session || !data.user) {
          return { status: 401, headers, body: { error: error?.message || 'Invalid credentials.' } };
        }
        const repo = getRepositoryForUser(data.session.access_token);
        const profile = await repo.ensureProfile({
          userId: data.user.id,
          email: data.user.email || parsed.data.email,
        });
        return { status: 200, headers, body: { token: data.session.access_token, profile } };
      }

      const repo = getLocalSqliteRepo();
      const authRec = await repo.getLocalAuthByEmail(parsed.data.email);
      if (!authRec || !verifyPassword(parsed.data.password, authRec.passwordHash)) {
        return { status: 401, headers, body: { error: 'Invalid email or password.' } };
      }
      const profile = await repo.getProfile(authRec.userId);
      const token = signLocalSessionToken({
        userId: authRec.userId,
        email: authRec.email,
        isDemoAccount: authRec.isDemoAccount,
      });
      logEvent('auth_login', { mode: 'local_sqlite' });
      return { status: 200, headers, body: { token, profile } };
    }

    // 3. Authenticated User Boundary
    const auth = await resolveAuthFromRequest(req.headers.authorization);
    if (!auth) {
      return { status: 401, headers, body: { error: 'Authentication required.' } };
    }

    const repo = auth.isDemoAccount ? getLocalSqliteRepo() : getRepositoryForUser(auth.accessToken);
    if (auth.isDemoAccount && !(await repo.getProfile(auth.userId))) {
      const curated = getCuratedData();
      const variant = auth.email.toLowerCase() === curated.samplePersonas.discoverPersona.email.toLowerCase()
        ? 'discover'
        : 'advance';
      await provisionSamplePersona(variant, auth.userId);
    }
    const profile = await repo.ensureProfile({
      userId: auth.userId,
      email: auth.email,
      isDemoAccount: auth.isDemoAccount,
    });

    // Hydration
    if (req.method === 'GET' && path === '/api/me') {
      const [
        education,
        experiences,
        certificates,
        preferences,
        skills,
        skillEvidence,
        targetGoals,
        jdAnalyses,
        gapAnalyses,
        roadmaps,
        projectRecommendations,
        assessmentAttempts,
        portfolioItems,
        interviewSessions,
        explorations,
        aiQuota,
      ] = await Promise.all([
        repo.listEducation(auth.userId),
        repo.listExperiences(auth.userId),
        repo.listCertificates(auth.userId),
        repo.getPreferences(auth.userId),
        repo.listSkills(auth.userId),
        repo.listSkillEvidence(auth.userId),
        repo.listTargetGoals(auth.userId),
        repo.listJDAnalyses(auth.userId),
        repo.listGapAnalyses(auth.userId),
        repo.listRoadmaps(auth.userId),
        repo.listProjectRecommendations(auth.userId),
        repo.listAssessmentAttempts(auth.userId),
        repo.listPortfolioItems(auth.userId),
        repo.listInterviewSessions(auth.userId),
        repo.listExplorations(auth.userId),
        getQuotaStatus(repo, auth.userId),
      ]);

      return {
        status: 200,
        headers,
        body: {
          profile,
          education,
          experiences,
          certificates,
          preferences,
          skills,
          skillEvidence,
          targetGoals,
          jdAnalyses,
          gapAnalyses,
          roadmaps,
          projectRecommendations,
          assessmentAttempts,
          portfolioItems,
          interviewSessions,
          explorations,
          aiQuota,
        },
      };
    }

    // Profile & Onboarding Mutations
    if (req.method === 'PATCH' && path === '/api/profile') {
      const schema = z.object({
        fullName: z.string().max(100).optional(),
        journeyMode: z.enum(['discover', 'advance']).optional(),
        stageLabel: z.string().max(80).optional(),
        location: z.string().max(100).optional(),
        bio: z.string().max(600).optional(),
        hobbies: z.array(z.string().max(80)).optional(),
        interests: z.array(z.string().max(80)).optional(),
        learningPreferences: z.array(z.string().max(80)).optional(),
        weeklyHours: z.number().int().min(1).max(60).optional(),
        budgetPreference: z.enum(['free_only', 'low_cost', 'flexible']).optional(),
        timelineWeeks: z.number().int().min(1).max(52).optional(),
        constraints: z.string().max(400).optional(),
        longTermGoal: z.string().max(400).optional(),
        onboardingStep: z.number().int().min(0).max(10).optional(),
        onboardingCompleted: z.boolean().optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid profile update.' } };
      const updated = await repo.updateProfile(auth.userId, parsed.data);
      return { status: 200, headers, body: { profile: updated } };
    }

    if (req.method === 'POST' && path === '/api/profile/education') {
      const schema = z.object({
        level: z.string().min(1).max(80),
        degree: z.string().max(120).default(''),
        institution: z.string().max(120).default(''),
        yearLabel: z.string().max(40).default(''),
        stream: z.string().max(80).default(''),
        coursework: z.array(z.string().max(80)).default([]),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid education fields.' } };
      const record = await repo.addEducation(auth.userId, parsed.data);
      return { status: 201, headers, body: { record } };
    }

    if (req.method === 'DELETE' && path.startsWith('/api/profile/education/')) {
      await repo.deleteEducation(auth.userId, path.split('/').pop()!);
      return { status: 200, headers, body: { deleted: true } };
    }

    if (req.method === 'POST' && path === '/api/profile/experiences') {
      const schema = z.object({
        kind: z.enum(['internship', 'job', 'volunteering', 'leadership']),
        title: z.string().min(1).max(120),
        organization: z.string().min(1).max(120),
        duration: z.string().max(60).default(''),
        highlights: z.string().max(500).default(''),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid experience fields.' } };
      const record = await repo.addExperience(auth.userId, parsed.data);
      return { status: 201, headers, body: { record } };
    }

    if (req.method === 'DELETE' && path.startsWith('/api/profile/experiences/')) {
      await repo.deleteExperience(auth.userId, path.split('/').pop()!);
      return { status: 200, headers, body: { deleted: true } };
    }

    if (req.method === 'POST' && path === '/api/profile/certificates') {
      const schema = z.object({
        title: z.string().min(1).max(140),
        issuer: z.string().min(1).max(120),
        issuedDate: z.string().max(40).default(''),
        credentialUrl: z.string().max(400).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid certificate fields.' } };
      const record = await repo.addCertificate(auth.userId, parsed.data);
      return { status: 201, headers, body: { record } };
    }

    if (req.method === 'DELETE' && path.startsWith('/api/profile/certificates/')) {
      await repo.deleteCertificate(auth.userId, path.split('/').pop()!);
      return { status: 200, headers, body: { deleted: true } };
    }

    if (req.method === 'PUT' && path === '/api/profile/preferences') {
      const schema = z.object({
        preferredRoles: z.array(z.string()).optional(),
        preferredIndustries: z.array(z.string()).optional(),
        preferredCompanies: z.array(z.string()).optional(),
        preferredLocations: z.array(z.string()).optional(),
        workEnvironment: z.enum(['people_focused', 'independent', 'balanced']).optional(),
        workStyleTags: z.array(z.string()).optional(),
        mobility: z.enum(['local_only', 'relocate_country', 'remote_or_global']).optional(),
        salaryExpectation: z.string().max(120).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid preferences.' } };
      const preferences = await repo.upsertPreferences(auth.userId, parsed.data);
      return { status: 200, headers, body: { preferences } };
    }

    // Skills & Evidence
    if (req.method === 'POST' && path === '/api/skills') {
      const schema = z.object({
        name: z.string().min(1).max(80),
        category: z.enum(['technical', 'non_technical', 'domain']).default('technical'),
        level: z.enum(['beginner', 'intermediate', 'advanced']).default('beginner'),
        evidenceStatus: z
          .enum(['not_assessed', 'self_reported', 'inferred', 'assessed', 'demonstrated', 'project_supported'])
          .default('self_reported'),
        source: z.string().max(160).default('User profile entry'),
        confidence: z.number().min(0).max(1).default(0.45),
        notes: z.string().max(300).optional(),
      });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid skill record.' } };
      const skill = await repo.upsertSkill(auth.userId, parsed.data);
      await repo.addSkillEvidence(auth.userId, {
        skillId: skill.id,
        evidenceType: parsed.data.evidenceStatus === 'inferred' ? 'hobby_inference' : 'self_report',
        summary: parsed.data.source,
        confidence: parsed.data.confidence,
      });
      return { status: 201, headers, body: { skill } };
    }

    if (req.method === 'DELETE' && path.startsWith('/api/skills/')) {
      await repo.deleteSkill(auth.userId, path.split('/').pop()!);
      return { status: 200, headers, body: { deleted: true } };
    }

    if (req.method === 'GET' && path === '/api/profile/export') {
      const exportData = await repo.exportUserData(auth.userId);
      return { status: 200, headers, body: exportData };
    }

    if (req.method === 'DELETE' && path === '/api/profile/account') {
      await repo.deleteUserAccount(auth.userId);
      return { status: 200, headers, body: { deleted: true } };
    }

    // Target Lab (Hero)
    if (req.method === 'POST' && path === '/api/target-lab/fetch-url') {
      const r = await handleFetchJobUrl(req.body);
      return { status: r.status, headers, body: r.payload };
    }

    if (req.method === 'POST' && path === '/api/target-lab/analyze') {
      const r = await handleTargetLabAnalyze({ repo, userId: auth.userId, profile, body: req.body });
      logEvent('target_lab_analyze', { status: r.status });
      return { status: r.status, headers, body: r.payload };
    }

    // Discover
    if (req.method === 'POST' && path === '/api/discover/explore') {
      const r = await handleDiscoverExplore({ repo, userId: auth.userId, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    // Assessments
    if (req.method === 'POST' && path === '/api/assessments/start') {
      const r = await handleStartAssessment({ repo, userId: auth.userId, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    if (req.method === 'POST' && path === '/api/assessments/submit') {
      const r = await handleSubmitAssessment({ repo, userId: auth.userId, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    // Roadmap
    if (req.method === 'POST' && path === '/api/roadmap/generate') {
      const r = await handleGenerateOrReplanRoadmap({ repo, userId: auth.userId, profile, body: req.body, isReplan: false });
      return { status: r.status, headers, body: r.payload };
    }

    if (req.method === 'POST' && path === '/api/roadmap/replan') {
      const r = await handleGenerateOrReplanRoadmap({ repo, userId: auth.userId, profile, body: req.body, isReplan: true });
      return { status: r.status, headers, body: r.payload };
    }

    const taskMatch = path.match(/^\/api\/roadmap\/([^/]+)\/tasks\/([^/]+)$/);
    if (req.method === 'PATCH' && taskMatch) {
      const schema = z.object({ status: z.enum(['todo', 'in_progress', 'done', 'skipped']) });
      const parsed = schema.safeParse(req.body);
      if (!parsed.success) return { status: 400, headers, body: { error: 'Invalid task status.' } };
      const roadmap = await repo.updateRoadmapTaskStatus(auth.userId, taskMatch[1], taskMatch[2], parsed.data.status);
      if (!roadmap) return { status: 404, headers, body: { error: 'Roadmap or task not found.' } };
      return { status: 200, headers, body: { roadmap } };
    }

    // Portfolio
    if (req.method === 'POST' && path === '/api/portfolio') {
      const r = await handleCreatePortfolioItem({ repo, userId: auth.userId, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    if (req.method === 'DELETE' && path.startsWith('/api/portfolio/')) {
      await repo.deletePortfolioItem(auth.userId, path.split('/').pop()!);
      return { status: 200, headers, body: { deleted: true } };
    }

    // Interview Prep
    if (req.method === 'POST' && path === '/api/interview/generate') {
      const r = await handleGenerateInterview({ repo, userId: auth.userId, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    const fbMatch = path.match(/^\/api\/interview\/([^/]+)\/feedback$/);
    if (req.method === 'POST' && fbMatch) {
      const r = await handleInterviewFeedback({ repo, userId: auth.userId, sessionId: fbMatch[1], body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    // Opportunities
    if (req.method === 'GET' && path === '/api/opportunities') {
      const r = await handleListOpportunities({ repo, userId: auth.userId });
      return { status: r.status, headers, body: r.payload };
    }

    // Context-aware AI Chat
    if (req.method === 'GET' && path === '/api/chat') {
      const thread = await repo.getOrCreateChatThread(auth.userId);
      return { status: 200, headers, body: { thread } };
    }

    if (req.method === 'POST' && path === '/api/chat') {
      const r = await handleChatMessage({ repo, userId: auth.userId, profile, body: req.body });
      return { status: r.status, headers, body: r.payload };
    }

    return { status: 404, headers, body: { error: `Unknown API route: ${req.method} ${path}` } };
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Internal server error';
    logEvent('api_error', { path, method: req.method, message: message.slice(0, 120) });
    return { status: 500, headers, body: { error: 'Unexpected server error. Your saved data is safe.' } };
  }
}
