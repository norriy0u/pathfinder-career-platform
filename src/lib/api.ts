import type {
  AIQuotaStatus,
  AssessmentAttempt,
  CertificateRecord,
  ChatMessageRecord,
  CuratedRole,
  DiscoverExplorationInput,
  DiscoverExplorationResult,
  EducationRecord,
  ExperienceRecord,
  FreeResource,
  GapAnalysis,
  InterviewSession,
  JDAnalysis,
  OpportunityItem,
  PortfolioItem,
  ProjectRecommendation,
  RoadmapPlan,
  SkillEvidenceRecord,
  TargetGoal,
  UserPreferences,
  UserProfile,
  UserSkill,
} from '@shared/types';

export interface WorkspaceHydration {
  profile: UserProfile;
  education: EducationRecord[];
  experiences: ExperienceRecord[];
  certificates: CertificateRecord[];
  preferences: UserPreferences;
  skills: UserSkill[];
  skillEvidence: SkillEvidenceRecord[];
  targetGoals: TargetGoal[];
  jdAnalyses: JDAnalysis[];
  gapAnalyses: GapAnalysis[];
  roadmaps: RoadmapPlan[];
  projectRecommendations: ProjectRecommendation[];
  assessmentAttempts: AssessmentAttempt[];
  portfolioItems: PortfolioItem[];
  interviewSessions: InterviewSession[];
  explorations: DiscoverExplorationResult[];
  aiQuota: AIQuotaStatus;
}

export interface CatalogResponse {
  roles: CuratedRole[];
  resources: FreeResource[];
  researchSources: {
    id: string;
    title: string;
    url: string;
    publisher: string;
    kind: string;
    domains: string[];
    summary: string;
    lastVerified: string;
  }[];
}

const TOKEN_STORAGE_KEY = 'pathfinder_auth_token';

export function getStoredToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_STORAGE_KEY);
  } catch {
    return null;
  }
}

export function setStoredToken(token: string | null): void {
  try {
    if (token) localStorage.setItem(TOKEN_STORAGE_KEY, token);
    else localStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // ignore storage quota errors
  }
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(init?.headers as Record<string, string> | undefined),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(path, { ...init, headers });
  const text = await res.text();
  let json: unknown = null;
  if (text) {
    try {
      json = JSON.parse(text);
    } catch {
      json = { error: text };
    }
  }
  if (!res.ok) {
    const errObj = json as { error?: string } | null;
    throw new ApiError(res.status, errObj?.error || `Request failed (${res.status})`);
  }
  return json as T;
}

export const api = {
  health: () =>
    request<{
      status: string;
      storageMode: 'supabase' | 'local_sqlite';
      aiEnabled: boolean;
      provider: string;
      models: { primary: string; fast: string };
    }>('/api/health'),
  catalog: () => request<CatalogResponse>('/api/roles'),
  demoLogin: (variant: 'advance' | 'discover') =>
    request<{ token: string; profile: UserProfile }>('/api/auth/demo', {
      method: 'POST',
      body: JSON.stringify({ variant }),
    }),
  signup: (payload: {
    email: string;
    password: string;
    fullName: string;
    journeyMode: 'discover' | 'advance';
    turnstileToken?: string;
  }) =>
    request<{ token?: string; profile?: UserProfile; requiresEmailConfirmation?: boolean; message?: string }>(
      '/api/auth/signup',
      { method: 'POST', body: JSON.stringify(payload) },
    ),
  login: (payload: { email: string; password: string }) =>
    request<{ token: string; profile: UserProfile }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  me: () => request<WorkspaceHydration>('/api/me'),
  updateProfile: (patch: Partial<UserProfile>) =>
    request<{ profile: UserProfile }>('/api/profile', { method: 'PATCH', body: JSON.stringify(patch) }),
  addEducation: (record: Omit<EducationRecord, 'id' | 'userId'>) =>
    request<{ record: EducationRecord }>('/api/profile/education', { method: 'POST', body: JSON.stringify(record) }),
  deleteEducation: (id: string) =>
    request<{ deleted: boolean }>(`/api/profile/education/${id}`, { method: 'DELETE' }),
  addExperience: (record: Omit<ExperienceRecord, 'id' | 'userId'>) =>
    request<{ record: ExperienceRecord }>('/api/profile/experiences', { method: 'POST', body: JSON.stringify(record) }),
  deleteExperience: (id: string) =>
    request<{ deleted: boolean }>(`/api/profile/experiences/${id}`, { method: 'DELETE' }),
  addCertificate: (record: Omit<CertificateRecord, 'id' | 'userId'>) =>
    request<{ record: CertificateRecord }>('/api/profile/certificates', { method: 'POST', body: JSON.stringify(record) }),
  deleteCertificate: (id: string) =>
    request<{ deleted: boolean }>(`/api/profile/certificates/${id}`, { method: 'DELETE' }),
  upsertPreferences: (prefs: Partial<UserPreferences>) =>
    request<{ preferences: UserPreferences }>('/api/profile/preferences', { method: 'PUT', body: JSON.stringify(prefs) }),
  upsertSkill: (skill: {
    name: string;
    category: UserSkill['category'];
    level: UserSkill['level'];
    evidenceStatus: UserSkill['evidenceStatus'];
    source: string;
    confidence: number;
    notes?: string;
  }) => request<{ skill: UserSkill }>('/api/skills', { method: 'POST', body: JSON.stringify(skill) }),
  deleteSkill: (id: string) => request<{ deleted: boolean }>(`/api/skills/${id}`, { method: 'DELETE' }),
  exportData: () => request<unknown>('/api/profile/export'),
  deleteAccount: () => request<{ deleted: boolean }>('/api/profile/account', { method: 'DELETE' }),
  fetchJobUrl: (url: string) =>
    request<{ finalUrl: string; pageTitle: string; extractedText: string }>('/api/target-lab/fetch-url', {
      method: 'POST',
      body: JSON.stringify({ url }),
    }),
  analyzeTarget: (payload: {
    roleId?: string;
    roleTitle: string;
    companyName?: string;
    industry?: string;
    inputType: 'role_only' | 'pasted_jd' | 'job_url';
    sourceUrl?: string;
    rawJdText?: string;
  }) =>
    request<{
      goal: TargetGoal;
      jdAnalysis: JDAnalysis;
      gapAnalysis: GapAnalysis;
      projects: ProjectRecommendation[];
      aiMeta: { kind: string; reason?: string; model?: string; fromCache?: boolean; retryAfterSeconds?: number };
    }>('/api/target-lab/analyze', { method: 'POST', body: JSON.stringify(payload) }),
  exploreDiscover: (input: DiscoverExplorationInput) =>
    request<{
      exploration: DiscoverExplorationResult;
      aiMeta: { kind: string; reason?: string };
    }>('/api/discover/explore', { method: 'POST', body: JSON.stringify(input) }),
  startAssessment: (roleId: string) =>
    request<{
      roleId: string;
      roleTitle: string;
      adaptiveRuleNote: string;
      items: {
        id: string;
        skillName: string;
        difficulty: 'beginner' | 'intermediate' | 'advanced';
        itemType: 'mcq' | 'scenario' | 'practical_challenge' | 'short_case';
        prompt: string;
        contextSnippet?: string;
        options?: string[];
        source: string;
      }[];
    }>('/api/assessments/start', { method: 'POST', body: JSON.stringify({ roleId }) }),
  submitAssessment: (payload: {
    roleId: string;
    submissions: { itemId: string; answer: string; confidenceRating: number }[];
  }) => request<{ attempt: AssessmentAttempt }>('/api/assessments/submit', { method: 'POST', body: JSON.stringify(payload) }),
  generateRoadmap: (payload?: { targetGoalId?: string; weeklyHours?: number; timelineWeeks?: number }) =>
    request<{ roadmap: RoadmapPlan; aiMeta: { kind: string; reason?: string } }>('/api/roadmap/generate', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  replanRoadmap: (payload: {
    targetGoalId?: string;
    weeklyHours?: number;
    timelineWeeks?: number;
    replanReason?: string;
  }) =>
    request<{ roadmap: RoadmapPlan; aiMeta: { kind: string; reason?: string } }>('/api/roadmap/replan', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  updateTaskStatus: (roadmapId: string, taskId: string, status: 'todo' | 'in_progress' | 'done' | 'skipped') =>
    request<{ roadmap: RoadmapPlan }>(`/api/roadmap/${roadmapId}/tasks/${taskId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    }),
  createPortfolioItem: (payload: {
    title: string;
    targetRoleTitle?: string;
    problemStatement: string;
    toolsUsed: string[];
    userContribution: string;
    implementationSummary: string;
    resultsAndValidation: string;
    evidenceLinks: string[];
    skillsDemonstrated: string[];
    roleRelevance?: string;
    improvementAreas?: string;
    requestAIPolish?: boolean;
  }) => request<{ item: PortfolioItem }>('/api/portfolio', { method: 'POST', body: JSON.stringify(payload) }),
  deletePortfolioItem: (id: string) =>
    request<{ deleted: boolean }>(`/api/portfolio/${id}`, { method: 'DELETE' }),
  generateInterview: (payload?: { targetGoalId?: string; roleTitle?: string; companyName?: string }) =>
    request<{ session: InterviewSession }>('/api/interview/generate', {
      method: 'POST',
      body: JSON.stringify(payload || {}),
    }),
  submitInterviewFeedback: (sessionId: string, questionId: string, answerText: string) =>
    request<{ session: InterviewSession; aiMeta: { kind: string; reason?: string } }>(
      `/api/interview/${sessionId}/feedback`,
      { method: 'POST', body: JSON.stringify({ questionId, answerText }) },
    ),
  opportunities: () => request<{ liveStatusNote: string; items: OpportunityItem[] }>('/api/opportunities'),
  getChat: () =>
    request<{
      thread: { threadId: string; title: string; summary: string; messages: ChatMessageRecord[] };
    }>('/api/chat'),
  sendChat: (message: string) =>
    request<{
      userMessage: ChatMessageRecord;
      assistantMessage: ChatMessageRecord;
      aiMeta: { kind: string; reason?: string };
    }>('/api/chat', { method: 'POST', body: JSON.stringify({ message }) }),
};
