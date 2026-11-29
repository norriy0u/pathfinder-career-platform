import type {
  AssessmentAttempt,
  CertificateRecord,
  ChatMessageRecord,
  DiscoverExplorationResult,
  EducationRecord,
  ExperienceRecord,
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
} from '../../shared/types.js';
import type { UsageSnapshot } from '../ai/rateLimit.js';

export interface AuthAccountRecord {
  userId: string;
  email: string;
  passwordHash: string;
  isDemoAccount: boolean;
}

export interface ChatThreadBundle {
  threadId: string;
  title: string;
  summary: string;
  summarizedMessageCount: number;
  messages: ChatMessageRecord[];
}

export interface UserExportPayload {
  exportedAt: string;
  profile: UserProfile;
  education: EducationRecord[];
  skills: UserSkill[];
  skillEvidence: SkillEvidenceRecord[];
  experiences: ExperienceRecord[];
  certificates: CertificateRecord[];
  preferences: UserPreferences;
  explorations: DiscoverExplorationResult[];
  targetGoals: TargetGoal[];
  jdAnalyses: JDAnalysis[];
  gapAnalyses: GapAnalysis[];
  assessments: AssessmentAttempt[];
  roadmaps: RoadmapPlan[];
  projectRecommendations: ProjectRecommendation[];
  portfolioItems: PortfolioItem[];
  interviewSessions: InterviewSession[];
  chatMessages: ChatMessageRecord[];
}

export interface StorageRepository {
  readonly mode: 'supabase' | 'local_sqlite';

  // Auth / User Lifecycle
  createLocalUser?(params: {
    email: string;
    passwordHash: string;
    fullName: string;
    journeyMode: 'discover' | 'advance';
    isDemoAccount?: boolean;
  }): Promise<UserProfile>;
  getLocalAuthByEmail?(email: string): Promise<AuthAccountRecord | null>;
  ensureProfile(params: {
    userId: string;
    email: string;
    fullName?: string;
    journeyMode?: 'discover' | 'advance';
    isDemoAccount?: boolean;
  }): Promise<UserProfile>;
  getProfile(userId: string): Promise<UserProfile | null>;
  updateProfile(userId: string, patch: Partial<UserProfile>): Promise<UserProfile>;
  deleteUserAccount(userId: string): Promise<void>;
  exportUserData(userId: string): Promise<UserExportPayload>;

  // Education / Experiences / Certificates / Preferences
  listEducation(userId: string): Promise<EducationRecord[]>;
  addEducation(userId: string, record: Omit<EducationRecord, 'id' | 'userId'>): Promise<EducationRecord>;
  deleteEducation(userId: string, id: string): Promise<void>;

  listExperiences(userId: string): Promise<ExperienceRecord[]>;
  addExperience(userId: string, record: Omit<ExperienceRecord, 'id' | 'userId'>): Promise<ExperienceRecord>;
  deleteExperience(userId: string, id: string): Promise<void>;

  listCertificates(userId: string): Promise<CertificateRecord[]>;
  addCertificate(userId: string, record: Omit<CertificateRecord, 'id' | 'userId'>): Promise<CertificateRecord>;
  deleteCertificate(userId: string, id: string): Promise<void>;

  getPreferences(userId: string): Promise<UserPreferences>;
  upsertPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences>;

  // Skills & Evidence
  listSkills(userId: string): Promise<UserSkill[]>;
  upsertSkill(
    userId: string,
    skill: {
      name: string;
      category: UserSkill['category'];
      level: UserSkill['level'];
      evidenceStatus: UserSkill['evidenceStatus'];
      source: string;
      confidence: number;
      notes?: string;
    },
  ): Promise<UserSkill>;
  deleteSkill(userId: string, skillId: string): Promise<void>;
  listSkillEvidence(userId: string): Promise<SkillEvidenceRecord[]>;
  addSkillEvidence(userId: string, ev: Omit<SkillEvidenceRecord, 'id' | 'userId' | 'recordedAt'>): Promise<SkillEvidenceRecord>;

  // Discover Explorations
  saveExploration(userId: string, result: DiscoverExplorationResult): Promise<DiscoverExplorationResult>;
  listExplorations(userId: string): Promise<DiscoverExplorationResult[]>;

  // Target Lab: Goals, JDs, Gaps, Project Recommendations
  createTargetGoal(userId: string, goal: Omit<TargetGoal, 'id' | 'userId' | 'createdAt'>): Promise<TargetGoal>;
  listTargetGoals(userId: string): Promise<TargetGoal[]>;
  saveJDAnalysis(userId: string, contentHash: string, analysis: JDAnalysis): Promise<JDAnalysis>;
  listJDAnalyses(userId: string): Promise<JDAnalysis[]>;
  saveGapAnalysis(userId: string, gap: GapAnalysis): Promise<GapAnalysis>;
  listGapAnalyses(userId: string): Promise<GapAnalysis[]>;
  saveProjectRecommendations(
    userId: string,
    targetGoalId: string,
    items: ProjectRecommendation[],
  ): Promise<ProjectRecommendation[]>;
  listProjectRecommendations(userId: string): Promise<ProjectRecommendation[]>;

  // Assessments
  saveAssessmentAttempt(userId: string, attempt: AssessmentAttempt): Promise<AssessmentAttempt>;
  listAssessmentAttempts(userId: string): Promise<AssessmentAttempt[]>;

  // Roadmaps
  saveRoadmap(userId: string, roadmap: RoadmapPlan): Promise<RoadmapPlan>;
  getLatestRoadmap(userId: string): Promise<RoadmapPlan | null>;
  listRoadmaps(userId: string): Promise<RoadmapPlan[]>;
  updateRoadmapTaskStatus(
    userId: string,
    roadmapId: string,
    taskId: string,
    status: 'todo' | 'in_progress' | 'done' | 'skipped',
  ): Promise<RoadmapPlan | null>;

  // Portfolio
  createPortfolioItem(
    userId: string,
    item: Omit<PortfolioItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
  ): Promise<PortfolioItem>;
  updatePortfolioItem(userId: string, id: string, patch: Partial<PortfolioItem>): Promise<PortfolioItem | null>;
  listPortfolioItems(userId: string): Promise<PortfolioItem[]>;
  deletePortfolioItem(userId: string, id: string): Promise<void>;

  // Interview Prep
  saveInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession>;
  listInterviewSessions(userId: string): Promise<InterviewSession[]>;
  updateInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession>;

  // Chat Memory
  getOrCreateChatThread(userId: string): Promise<ChatThreadBundle>;
  appendChatMessage(
    userId: string,
    threadId: string,
    message: Omit<ChatMessageRecord, 'id' | 'createdAt'>,
  ): Promise<ChatMessageRecord>;
  updateChatSummary(userId: string, threadId: string, summary: string, count: number): Promise<void>;

  // Shared Opportunities Cache
  listCachedOpportunities(): Promise<OpportunityItem[]>;
  saveCachedOpportunities(items: OpportunityItem[]): Promise<void>;

  // AI Quota & Cache
  getAIUsage(userId: string, dateStr: string): Promise<{ user: UsageSnapshot; globalRequests: number }>;
  incrementAIUsage(userId: string, dateStr: string, tokensUsed: number): Promise<void>;
  getAICache<T>(cacheKey: string): Promise<T | null>;
  setAICache(cacheKey: string, taskType: string, model: string, payload: unknown): Promise<void>;
}
