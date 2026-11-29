export type JourneyMode = 'discover' | 'advance';

export type EvidenceStatus =
  | 'not_assessed'
  | 'self_reported'
  | 'inferred'
  | 'assessed'
  | 'demonstrated'
  | 'project_supported';

export type SkillLevel = 'beginner' | 'intermediate' | 'advanced';

export type ProvenanceLabel =
  | 'Verified source'
  | 'Public job description'
  | 'Industry-level expectation'
  | 'Curated PATHFINDER data'
  | 'AI-generated suggestion'
  | 'Rule-based (no AI)';

export interface ProvenanceInfo {
  label: ProvenanceLabel;
  source: string;
  retrievedAt?: string;
  note?: string;
}

export interface UserProfile {
  id: string;
  email: string;
  fullName: string;
  journeyMode: JourneyMode;
  stageLabel: string; // e.g., "Class 12", "UG Year 3", "Career Changer"
  location: string;
  bio: string;
  hobbies: string[];
  interests: string[];
  learningPreferences: string[];
  weeklyHours: number;
  budgetPreference: 'free_only' | 'low_cost' | 'flexible';
  timelineWeeks: number;
  constraints: string;
  longTermGoal: string;
  onboardingStep: number;
  onboardingCompleted: boolean;
  isDemoAccount: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EducationRecord {
  id: string;
  userId: string;
  level: string; // Class 12, Undergraduate, Postgraduate, Diploma, Self-taught
  degree: string;
  institution: string;
  yearLabel: string;
  stream: string;
  coursework: string[];
}

export interface UserSkill {
  id: string;
  userId: string;
  name: string;
  normalizedName: string;
  category: 'technical' | 'non_technical' | 'domain';
  level: SkillLevel;
  evidenceStatus: EvidenceStatus;
  source: string;
  confidence: number; // 0..1 deterministic or explicit confidence
  verifiedAt?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SkillEvidenceRecord {
  id: string;
  userId: string;
  skillId: string;
  evidenceType: 'assessment' | 'project' | 'coursework' | 'certificate' | 'experience' | 'hobby_inference' | 'self_report';
  summary: string;
  referenceUrl?: string;
  confidence: number;
  recordedAt: string;
}

export interface ExperienceRecord {
  id: string;
  userId: string;
  kind: 'internship' | 'job' | 'volunteering' | 'leadership';
  title: string;
  organization: string;
  duration: string;
  highlights: string;
}

export interface CertificateRecord {
  id: string;
  userId: string;
  title: string;
  issuer: string;
  issuedDate: string;
  credentialUrl?: string;
}

export interface UserPreferences {
  userId: string;
  preferredRoles: string[];
  preferredIndustries: string[];
  preferredCompanies: string[];
  preferredLocations: string[];
  workEnvironment: 'people_focused' | 'independent' | 'balanced';
  workStyleTags: string[]; // creative, analytical, practical, research, organisational
  mobility: 'local_only' | 'relocate_country' | 'remote_or_global';
  salaryExpectation: string;
}

export type RoleDomain =
  | 'Software & Systems'
  | 'Data & AI'
  | 'Cybersecurity & GRC'
  | 'Cloud & DevOps'
  | 'Embedded & Electronics'
  | 'Product & Design'
  | 'Commerce & Finance'
  | 'Business & Management'
  | 'Science & Research'
  | 'Healthcare Technology';

export interface CuratedRoleSkill {
  skillName: string;
  normalizedName: string;
  importance: 'essential' | 'desirable';
  targetLevel: SkillLevel;
  category: 'technical' | 'non_technical' | 'domain';
  prerequisites: string[];
  evidenceExpectation: string;
}

export interface FreeResource {
  id: string;
  title: string;
  url: string;
  provider: string;
  cost: 'Free';
  format: 'course' | 'docs' | 'interactive' | 'dataset' | 'guide';
  skillTags: string[];
  estimatedHours: number;
  source: string;
  lastVerified: string;
  confidence: 'high' | 'medium';
  isSearchSuggestion?: boolean;
}

export interface CuratedRole {
  id: string;
  slug: string;
  title: string;
  family: string;
  domain: RoleDomain;
  isTechRole: boolean;
  coverageDepth: 'deep' | 'light';
  coverageNote: string;
  summary: string;
  dayToDay: string[];
  educationPathways: string[];
  tradeOffs: string[];
  tryItExperiments: { title: string; duration: string; description: string }[];
  requiredSkills: CuratedRoleSkill[];
  resourceIds: string[];
  projectTemplateIds: string[];
  source: string;
  lastVerified: string;
  confidence: 'high' | 'medium';
}

export interface TargetGoal {
  id: string;
  userId: string;
  roleId?: string;
  roleTitle: string;
  companyName?: string;
  industry?: string;
  inputType: 'role_only' | 'pasted_jd' | 'job_url';
  sourceUrl?: string;
  rawJdText?: string;
  isPrimary: boolean;
  createdAt: string;
}

export interface ExtractedRequirement {
  skillName: string;
  normalizedName: string;
  category: 'technical' | 'non_technical' | 'domain' | 'tool' | 'qualification';
  importance: 'essential' | 'desirable';
  importanceReason: string; // e.g., "Explicit 'Required' in JD sentence 3" or "Industry-level expectation"
  targetLevel: SkillLevel;
  sourceQuote: string; // JD sentence reference or "Industry-level expectation"
  provenance: ProvenanceInfo;
}

export interface JDAnalysis {
  id: string;
  userId: string;
  targetGoalId: string;
  roleTitle: string;
  companyName?: string;
  domain: string;
  experienceLevel: string;
  responsibilities: { text: string; sourceQuote: string }[];
  requirements: ExtractedRequirement[];
  toolsAndTech: string[];
  qualifications: string[];
  softSkills: string[];
  companySpecificAvailable: boolean;
  companyEvidenceNote: string;
  provenance: ProvenanceInfo;
  analyzedAt: string;
}

export type GapMatchStatus = 'strong' | 'partial' | 'gap' | 'unassessed';

export interface RequirementComparison {
  requirement: ExtractedRequirement;
  status: GapMatchStatus;
  userSkill?: UserSkill;
  evidenceSummary: string;
  missingEvidenceNote: string;
  nextAssessmentAction: string;
}

export interface GapAnalysis {
  id: string;
  userId: string;
  targetGoalId: string;
  jdAnalysisId: string;
  comparisons: RequirementComparison[];
  strengths: string[];
  gaps: string[];
  missingEvidence: string[];
  nextAssessments: string[];
  coverageSummary: {
    strongCount: number;
    partialCount: number;
    gapCount: number;
    unassessedCount: number;
    totalRequirements: number;
    evidencedCount: number; // strong + verified partial
    verifiedEvidenceCount: number; // assessed/demonstrated/project_supported only
    coverageIndexPercent: number; // deterministic documented metric
    formulaNote: string;
    evidenceQualityNote: string;
  };
  provenance: ProvenanceInfo;
  createdAt: string;
}

export interface ProjectRecommendation {
  id: string;
  userId?: string;
  targetGoalId?: string;
  roleId?: string;
  title: string;
  problemStatement: string;
  whyItMatters: string;
  targetRequirementsDemonstrated: string[];
  roleRelevance: string;
  roleRelevanceProvenance: ProvenanceInfo;
  companyRelevanceNote: string;
  companyRelevanceProvenance: ProvenanceInfo;
  skillsDeveloped: string[];
  tools: string[];
  deliverable: string;
  portfolioPresentationGuide: string;
  difficulty: SkillLevel;
  variants: {
    beginner: string;
    intermediate: string;
    advanced: string;
  };
  feasibilityNote: string;
  estimatedHours: number;
  researchBrief?: {
    background: string;
    methodology: string[];
    architectureStages: string[];
    validationAndTesting: string[];
    documentationChecklist: string[];
    limitationsAndExtensions: string[];
    verifiedSources: {
      title: string;
      url: string;
      publisher: string;
      kind: 'standard' | 'dataset' | 'official_docs' | 'verified_url';
      lastVerified: string;
    }[];
    sourceProvenance: ProvenanceInfo;
    adaptationProvenance: ProvenanceInfo;
  };
  overallProvenance: ProvenanceInfo;
}

export interface RoadmapTask {
  id: string;
  stageId: string;
  title: string;
  description: string;
  whyThisTask: string;
  skillName: string;
  estimatedHours: number;
  weekNumber: number;
  dependencies: string[];
  taskType: 'learn' | 'practice' | 'project' | 'assessment' | 'portfolio' | 'interview';
  resourceTitle?: string;
  resourceUrl?: string;
  isSearchSuggestion?: boolean;
  completionCriteria: string;
  status: 'todo' | 'in_progress' | 'done' | 'skipped';
  provenance: ProvenanceInfo;
}

export interface RoadmapStage {
  id: string;
  title: string;
  milestone: string;
  orderIndex: number;
  tasks: RoadmapTask[];
}

export interface RoadmapPlan {
  id: string;
  userId: string;
  targetGoalId: string;
  roleTitle: string;
  weeklyHours: number;
  timelineWeeks: number;
  totalPlannedHours: number;
  skippedDemonstratedSkills: string[];
  stages: RoadmapStage[];
  lastDiffSummary?: string;
  provenance: ProvenanceInfo;
  updatedAt: string;
}

export interface AssessmentItem {
  id: string;
  roleSlug: string;
  skillName: string;
  difficulty: SkillLevel;
  itemType: 'mcq' | 'scenario' | 'practical_challenge' | 'short_case';
  prompt: string;
  contextSnippet?: string;
  options?: string[];
  correctOptionIndex?: number;
  rubricKeywords?: string[];
  explanation: string;
  source: string;
  lastVerified: string;
}

export interface AssessmentAttempt {
  id: string;
  userId: string;
  roleId: string;
  roleTitle: string;
  skillTargets: string[];
  initialDifficulty: SkillLevel;
  finalDifficulty: SkillLevel;
  difficultyHistory: SkillLevel[];
  answers: {
    itemId: string;
    skillName: string;
    difficulty: SkillLevel;
    userAnswer: string;
    confidenceRating: number; // 1..5
    isCorrect: boolean;
    feedback: string;
    provenance: ProvenanceInfo;
  }[];
  strengths: string[];
  improvementAreas: string[];
  notYetAssessed: string[];
  evidenceQualityNote: string;
  nextRecommendedExercise: string;
  completedAt: string;
}

export interface PortfolioItem {
  id: string;
  userId: string;
  title: string;
  targetRoleTitle?: string;
  problemStatement: string;
  toolsUsed: string[];
  userContribution: string;
  implementationSummary: string;
  resultsAndValidation: string;
  evidenceLinks: string[];
  skillsDemonstrated: string[];
  roleRelevance: string;
  improvementAreas: string;
  aiPolishedSummary?: string;
  provenance?: ProvenanceInfo;
  createdAt: string;
  updatedAt: string;
}

export interface OpportunityItem {
  id: string;
  title: string;
  company: string;
  location: string;
  domain: string;
  eligibility: string;
  skills: string[];
  duration?: string;
  stipendOrSalary?: string;
  deadline?: string;
  statusLabel?: string; // only populated if source explicitly says open
  officialUrl: string;
  sourceName: string;
  sourceUrl: string;
  lastCheckedAt: string;
  isFallbackSearchStrategy: boolean;
  searchQuerySuggestion?: string;
  matchSummary?: string;
  gapsToClose?: string[];
  provenance: ProvenanceInfo;
}

export interface InterviewQuestionItem {
  id: string;
  category: 'technical' | 'behavioral' | 'situational';
  question: string;
  tiedRequirement: string;
  whatGoodLooksLike: string;
  userDraftAnswer?: string;
  feedback?: {
    strengths: string[];
    missingPoints: string[];
    improvedStructureTip: string;
    provenance: ProvenanceInfo;
  };
}

export interface InterviewSession {
  id: string;
  userId: string;
  targetGoalId?: string;
  roleTitle: string;
  companyName?: string;
  disclaimer: string; // "Practice questions for this role"
  questions: InterviewQuestionItem[];
  provenance: ProvenanceInfo;
  createdAt: string;
}

export interface ChatMessageRecord {
  id: string;
  threadId: string;
  role: 'user' | 'assistant';
  content: string;
  contextUsed?: string[];
  provenance?: ProvenanceInfo;
  createdAt: string;
}

export interface DiscoverExplorationInput {
  likedSubjects: string[];
  dislikedSubjects: string[];
  interests: string[];
  hobbies: string[];
  naturalActivities: string[];
  strengths: string[];
  struggles: string[];
  workEnvironment: 'people_focused' | 'independent' | 'balanced';
  workStyles: string[];
  mobility: 'local_only' | 'relocate_country' | 'remote_or_global';
  educationConstraint: string;
  financialConstraint: string;
  salaryExpectation: string;
  longTermGoals: string;
  learningStyle: string;
}

export interface InferredSkillCandidate {
  skillName: string;
  derivedFromHobbyOrActivity: string;
  rationale: string;
  suggestedCategory: 'technical' | 'non_technical' | 'domain';
  status: 'pending' | 'accepted' | 'rejected';
}

export interface DiscoverRoleRecommendation {
  roleId: string;
  roleTitle: string;
  family: string;
  domain: RoleDomain;
  coverageDepth: 'deep' | 'light';
  whyItMayFit: string;
  supportingUserInputs: string[];
  whatRemainsUncertain: string[];
  educationPathway: string[];
  typicalSkills: string[];
  dayToDay: string[];
  tradeOffs: string[];
  tryItExperiments: { title: string; duration: string; description: string }[];
  provenance: ProvenanceInfo;
}

export interface DiscoverExplorationResult {
  id: string;
  userId: string;
  input: DiscoverExplorationInput;
  careerFamilies: { name: string; whyFits: string; matchingSignals: string[] }[];
  recommendations: DiscoverRoleRecommendation[];
  inferredSkills: InferredSkillCandidate[];
  revisionNote?: string;
  provenance: ProvenanceInfo;
  createdAt: string;
}

export interface AIQuotaStatus {
  aiEnabled: boolean;
  provider: string;
  modelPrimary: string;
  modelFast: string;
  userRequestsUsedToday: number;
  userRequestsDailyLimit: number;
  userTokensUsedToday: number;
  userTokensDailyLimit: number;
  remainingRequestsToday: number;
  storageMode: 'supabase' | 'local_sqlite';
}
