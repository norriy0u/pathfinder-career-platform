import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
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
import { normalizeSkillName } from '../domain/gapEngine.js';
import type {
  AuthAccountRecord,
  ChatThreadBundle,
  StorageRepository,
  UserExportPayload,
} from './types.js';

export class SqliteRepository implements StorageRepository {
  readonly mode = 'local_sqlite' as const;
  private db: DatabaseSync;

  constructor(dbPath?: string) {
    let resolvedPath = dbPath;
    if (!resolvedPath) {
      const defaultPath = path.resolve(process.cwd(), '.local-data/pathfinder.sqlite');
      if (process.env.VERCEL === '1') {
        resolvedPath = path.join(os.tmpdir(), 'pathfinder.sqlite');
      } else {
        try {
          fs.mkdirSync(path.dirname(defaultPath), { recursive: true });
          resolvedPath = defaultPath;
        } catch {
          resolvedPath = path.join(os.tmpdir(), 'pathfinder.sqlite');
        }
      }
    } else if (resolvedPath !== ':memory:') {
      fs.mkdirSync(path.dirname(resolvedPath), { recursive: true });
    }
    this.db = new DatabaseSync(resolvedPath);
    this.db.exec('PRAGMA foreign_keys = ON;');
    this.initSchema();
  }

  private initSchema(): void {
    this.db.exec(`
      CREATE TABLE IF NOT EXISTS local_accounts (
        user_id TEXT PRIMARY KEY,
        email TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        is_demo_account INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS profiles (
        id TEXT PRIMARY KEY,
        email TEXT NOT NULL,
        full_name TEXT NOT NULL DEFAULT '',
        journey_mode TEXT NOT NULL DEFAULT 'advance',
        stage_label TEXT NOT NULL DEFAULT 'Undergraduate',
        location TEXT NOT NULL DEFAULT '',
        bio TEXT NOT NULL DEFAULT '',
        hobbies TEXT NOT NULL DEFAULT '[]',
        interests TEXT NOT NULL DEFAULT '[]',
        learning_preferences TEXT NOT NULL DEFAULT '[]',
        weekly_hours INTEGER NOT NULL DEFAULT 8,
        budget_preference TEXT NOT NULL DEFAULT 'free_only',
        timeline_weeks INTEGER NOT NULL DEFAULT 12,
        constraints TEXT NOT NULL DEFAULT '',
        long_term_goal TEXT NOT NULL DEFAULT '',
        onboarding_step INTEGER NOT NULL DEFAULT 0,
        onboarding_completed INTEGER NOT NULL DEFAULT 0,
        is_demo_account INTEGER NOT NULL DEFAULT 0,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS education (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        level TEXT NOT NULL,
        degree TEXT NOT NULL,
        institution TEXT NOT NULL,
        year_label TEXT NOT NULL,
        stream TEXT NOT NULL,
        coursework TEXT NOT NULL DEFAULT '[]'
      );

      CREATE TABLE IF NOT EXISTS skills (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        name TEXT NOT NULL,
        normalized_name TEXT NOT NULL,
        category TEXT NOT NULL,
        level TEXT NOT NULL,
        evidence_status TEXT NOT NULL,
        source TEXT NOT NULL,
        confidence REAL NOT NULL,
        verified_at TEXT,
        notes TEXT NOT NULL DEFAULT '',
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL,
        UNIQUE(user_id, normalized_name)
      );

      CREATE TABLE IF NOT EXISTS skill_evidence (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        skill_id TEXT NOT NULL REFERENCES skills(id) ON DELETE CASCADE,
        evidence_type TEXT NOT NULL,
        summary TEXT NOT NULL,
        reference_url TEXT,
        confidence REAL NOT NULL,
        recorded_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS experiences (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        kind TEXT NOT NULL,
        title TEXT NOT NULL,
        organization TEXT NOT NULL,
        duration TEXT NOT NULL,
        highlights TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS certificates (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        issuer TEXT NOT NULL,
        issued_date TEXT NOT NULL,
        credential_url TEXT
      );

      CREATE TABLE IF NOT EXISTS preferences (
        user_id TEXT PRIMARY KEY REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS career_explorations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS target_goals (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS jd_analyses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        target_goal_id TEXT NOT NULL,
        content_hash TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS gap_analyses (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        target_goal_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS project_recommendations (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        target_goal_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS assessment_attempts (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        completed_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS roadmaps (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        target_goal_id TEXT NOT NULL,
        payload TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS portfolio_items (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS interview_sessions (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_threads (
        id TEXT PRIMARY KEY,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        summary TEXT NOT NULL DEFAULT '',
        summarized_message_count INTEGER NOT NULL DEFAULT 0,
        updated_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS chat_messages (
        id TEXT PRIMARY KEY,
        thread_id TEXT NOT NULL REFERENCES chat_threads(id) ON DELETE CASCADE,
        user_id TEXT NOT NULL REFERENCES profiles(id) ON DELETE CASCADE,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS opportunities (
        id TEXT PRIMARY KEY,
        payload TEXT NOT NULL,
        last_checked_at TEXT NOT NULL
      );

      CREATE TABLE IF NOT EXISTS ai_usage (
        user_id TEXT NOT NULL,
        usage_date TEXT NOT NULL,
        request_count INTEGER NOT NULL DEFAULT 0,
        token_count INTEGER NOT NULL DEFAULT 0,
        last_request_at TEXT NOT NULL,
        PRIMARY KEY (user_id, usage_date)
      );

      CREATE TABLE IF NOT EXISTS ai_cache (
        cache_key TEXT PRIMARY KEY,
        task_type TEXT NOT NULL,
        model TEXT NOT NULL,
        payload TEXT NOT NULL,
        created_at TEXT NOT NULL,
        expires_at TEXT NOT NULL
      );
    `);
  }

  private mapProfileRow(row: Record<string, unknown>): UserProfile {
    return {
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name || ''),
      journeyMode: row.journey_mode === 'discover' ? 'discover' : 'advance',
      stageLabel: String(row.stage_label || 'Undergraduate'),
      location: String(row.location || ''),
      bio: String(row.bio || ''),
      hobbies: JSON.parse(String(row.hobbies || '[]')),
      interests: JSON.parse(String(row.interests || '[]')),
      learningPreferences: JSON.parse(String(row.learning_preferences || '[]')),
      weeklyHours: Number(row.weekly_hours || 8),
      budgetPreference: (row.budget_preference as UserProfile['budgetPreference']) || 'free_only',
      timelineWeeks: Number(row.timeline_weeks || 12),
      constraints: String(row.constraints || ''),
      longTermGoal: String(row.long_term_goal || ''),
      onboardingStep: Number(row.onboarding_step || 0),
      onboardingCompleted: Boolean(row.onboarding_completed),
      isDemoAccount: Boolean(row.is_demo_account),
      createdAt: String(row.created_at),
      updatedAt: String(row.updated_at),
    };
  }

  async createLocalUser(params: {
    userId?: string;
    email: string;
    passwordHash: string;
    fullName: string;
    journeyMode: 'discover' | 'advance';
    isDemoAccount?: boolean;
  }): Promise<UserProfile> {
    const userId = params.userId || crypto.randomUUID();
    const now = new Date().toISOString();
    const emailNorm = params.email.trim().toLowerCase();

    this.db
      .prepare('INSERT INTO local_accounts (user_id, email, password_hash, is_demo_account, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(userId, emailNorm, params.passwordHash, params.isDemoAccount ? 1 : 0, now);

    return this.ensureProfile({
      userId,
      email: emailNorm,
      fullName: params.fullName,
      journeyMode: params.journeyMode,
      isDemoAccount: params.isDemoAccount,
    });
  }

  async getLocalAuthByEmail(email: string): Promise<AuthAccountRecord | null> {
    const row = this.db
      .prepare('SELECT user_id, email, password_hash, is_demo_account FROM local_accounts WHERE email = ?')
      .get(email.trim().toLowerCase()) as Record<string, unknown> | undefined;
    if (!row) return null;
    return {
      userId: String(row.user_id),
      email: String(row.email),
      passwordHash: String(row.password_hash),
      isDemoAccount: Boolean(row.is_demo_account),
    };
  }

  async ensureProfile(params: {
    userId: string;
    email: string;
    fullName?: string;
    journeyMode?: 'discover' | 'advance';
    isDemoAccount?: boolean;
  }): Promise<UserProfile> {
    const existing = await this.getProfile(params.userId);
    if (existing) return existing;
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO profiles (id, email, full_name, journey_mode, is_demo_account, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
      )
      .run(
        params.userId,
        params.email,
        params.fullName || '',
        params.journeyMode || 'advance',
        params.isDemoAccount ? 1 : 0,
        now,
        now,
      );
    const created = await this.getProfile(params.userId);
    if (!created) throw new Error('Failed to create local profile');
    return created;
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const row = this.db.prepare('SELECT * FROM profiles WHERE id = ?').get(userId) as Record<string, unknown> | undefined;
    return row ? this.mapProfileRow(row) : null;
  }

  async updateProfile(userId: string, patch: Partial<UserProfile>): Promise<UserProfile> {
    const current = await this.getProfile(userId);
    if (!current) throw new Error('Profile not found');
    const merged: UserProfile = {
      ...current,
      ...patch,
      id: current.id,
      updatedAt: new Date().toISOString(),
    };
    this.db
      .prepare(
        `UPDATE profiles SET
          full_name = ?, journey_mode = ?, stage_label = ?, location = ?, bio = ?,
          hobbies = ?, interests = ?, learning_preferences = ?, weekly_hours = ?,
          budget_preference = ?, timeline_weeks = ?, constraints = ?, long_term_goal = ?,
          onboarding_step = ?, onboarding_completed = ?, updated_at = ?
         WHERE id = ?`,
      )
      .run(
        merged.fullName,
        merged.journeyMode,
        merged.stageLabel,
        merged.location,
        merged.bio,
        JSON.stringify(merged.hobbies),
        JSON.stringify(merged.interests),
        JSON.stringify(merged.learningPreferences),
        merged.weeklyHours,
        merged.budgetPreference,
        merged.timelineWeeks,
        merged.constraints,
        merged.longTermGoal,
        merged.onboardingStep,
        merged.onboardingCompleted ? 1 : 0,
        merged.updatedAt,
        userId,
      );
    return merged;
  }

  async deleteUserAccount(userId: string): Promise<void> {
    this.db.prepare('DELETE FROM profiles WHERE id = ?').run(userId);
    this.db.prepare('DELETE FROM local_accounts WHERE user_id = ?').run(userId);
    this.db.prepare('DELETE FROM ai_usage WHERE user_id = ?').run(userId);
  }

  async exportUserData(userId: string): Promise<UserExportPayload> {
    const profile = await this.getProfile(userId);
    if (!profile) throw new Error('Profile not found');
    const chat = await this.getOrCreateChatThread(userId);
    return {
      exportedAt: new Date().toISOString(),
      profile,
      education: await this.listEducation(userId),
      skills: await this.listSkills(userId),
      skillEvidence: await this.listSkillEvidence(userId),
      experiences: await this.listExperiences(userId),
      certificates: await this.listCertificates(userId),
      preferences: await this.getPreferences(userId),
      explorations: await this.listExplorations(userId),
      targetGoals: await this.listTargetGoals(userId),
      jdAnalyses: await this.listJDAnalyses(userId),
      gapAnalyses: await this.listGapAnalyses(userId),
      assessments: await this.listAssessmentAttempts(userId),
      roadmaps: await this.listRoadmaps(userId),
      projectRecommendations: await this.listProjectRecommendations(userId),
      portfolioItems: await this.listPortfolioItems(userId),
      interviewSessions: await this.listInterviewSessions(userId),
      chatMessages: chat.messages,
    };
  }

  async listEducation(userId: string): Promise<EducationRecord[]> {
    const rows = this.db.prepare('SELECT * FROM education WHERE user_id = ?').all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      level: String(r.level),
      degree: String(r.degree),
      institution: String(r.institution),
      yearLabel: String(r.year_label),
      stream: String(r.stream),
      coursework: JSON.parse(String(r.coursework || '[]')),
    }));
  }

  async addEducation(userId: string, record: Omit<EducationRecord, 'id' | 'userId'>): Promise<EducationRecord> {
    const id = crypto.randomUUID();
    this.db
      .prepare(
        'INSERT INTO education (id, user_id, level, degree, institution, year_label, stream, coursework) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, userId, record.level, record.degree, record.institution, record.yearLabel, record.stream, JSON.stringify(record.coursework));
    return { id, userId, ...record };
  }

  async deleteEducation(userId: string, id: string): Promise<void> {
    this.db.prepare('DELETE FROM education WHERE id = ? AND user_id = ?').run(id, userId);
  }

  async listExperiences(userId: string): Promise<ExperienceRecord[]> {
    const rows = this.db.prepare('SELECT * FROM experiences WHERE user_id = ?').all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      kind: r.kind as ExperienceRecord['kind'],
      title: String(r.title),
      organization: String(r.organization),
      duration: String(r.duration),
      highlights: String(r.highlights),
    }));
  }

  async addExperience(userId: string, record: Omit<ExperienceRecord, 'id' | 'userId'>): Promise<ExperienceRecord> {
    const id = crypto.randomUUID();
    this.db
      .prepare('INSERT INTO experiences (id, user_id, kind, title, organization, duration, highlights) VALUES (?, ?, ?, ?, ?, ?, ?)')
      .run(id, userId, record.kind, record.title, record.organization, record.duration, record.highlights);
    return { id, userId, ...record };
  }

  async deleteExperience(userId: string, id: string): Promise<void> {
    this.db.prepare('DELETE FROM experiences WHERE id = ? AND user_id = ?').run(id, userId);
  }

  async listCertificates(userId: string): Promise<CertificateRecord[]> {
    const rows = this.db.prepare('SELECT * FROM certificates WHERE user_id = ?').all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      title: String(r.title),
      issuer: String(r.issuer),
      issuedDate: String(r.issued_date),
      credentialUrl: r.credential_url ? String(r.credential_url) : undefined,
    }));
  }

  async addCertificate(userId: string, record: Omit<CertificateRecord, 'id' | 'userId'>): Promise<CertificateRecord> {
    const id = crypto.randomUUID();
    this.db
      .prepare('INSERT INTO certificates (id, user_id, title, issuer, issued_date, credential_url) VALUES (?, ?, ?, ?, ?, ?)')
      .run(id, userId, record.title, record.issuer, record.issuedDate, record.credentialUrl || null);
    return { id, userId, ...record };
  }

  async deleteCertificate(userId: string, id: string): Promise<void> {
    this.db.prepare('DELETE FROM certificates WHERE id = ? AND user_id = ?').run(id, userId);
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const row = this.db.prepare('SELECT payload FROM preferences WHERE user_id = ?').get(userId) as { payload: string } | undefined;
    if (row) return JSON.parse(row.payload) as UserPreferences;
    return {
      userId,
      preferredRoles: [],
      preferredIndustries: [],
      preferredCompanies: [],
      preferredLocations: [],
      workEnvironment: 'balanced',
      workStyleTags: [],
      mobility: 'remote_or_global',
      salaryExpectation: '',
    };
  }

  async upsertPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const current = await this.getPreferences(userId);
    const merged: UserPreferences = { ...current, ...prefs, userId };
    this.db
      .prepare('INSERT INTO preferences (user_id, payload) VALUES (?, ?) ON CONFLICT(user_id) DO UPDATE SET payload = excluded.payload')
      .run(userId, JSON.stringify(merged));
    return merged;
  }

  async listSkills(userId: string): Promise<UserSkill[]> {
    const rows = this.db.prepare('SELECT * FROM skills WHERE user_id = ? ORDER BY updated_at DESC').all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      name: String(r.name),
      normalizedName: String(r.normalized_name),
      category: r.category as UserSkill['category'],
      level: r.level as UserSkill['level'],
      evidenceStatus: r.evidence_status as UserSkill['evidenceStatus'],
      source: String(r.source),
      confidence: Number(r.confidence),
      verifiedAt: r.verified_at ? String(r.verified_at) : undefined,
      notes: String(r.notes || ''),
      createdAt: String(r.created_at),
      updatedAt: String(r.updated_at),
    }));
  }

  async upsertSkill(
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
  ): Promise<UserSkill> {
    const normalized = normalizeSkillName(skill.name);
    const now = new Date().toISOString();
    const verifiedAt =
      skill.evidenceStatus === 'assessed' ||
      skill.evidenceStatus === 'demonstrated' ||
      skill.evidenceStatus === 'project_supported'
        ? now
        : null;

    const existing = this.db
      .prepare('SELECT id, created_at FROM skills WHERE user_id = ? AND normalized_name = ?')
      .get(userId, normalized) as { id: string; created_at: string } | undefined;

    const id = existing?.id || crypto.randomUUID();
    const createdAt = existing?.created_at || now;

    this.db
      .prepare(
        `INSERT INTO skills (id, user_id, name, normalized_name, category, level, evidence_status, source, confidence, verified_at, notes, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(user_id, normalized_name) DO UPDATE SET
          name = excluded.name,
          category = excluded.category,
          level = excluded.level,
          evidence_status = excluded.evidence_status,
          source = excluded.source,
          confidence = excluded.confidence,
          verified_at = COALESCE(excluded.verified_at, skills.verified_at),
          notes = excluded.notes,
          updated_at = excluded.updated_at`,
      )
      .run(
        id,
        userId,
        skill.name.trim(),
        normalized,
        skill.category,
        skill.level,
        skill.evidenceStatus,
        skill.source,
        skill.confidence,
        verifiedAt,
        skill.notes || '',
        createdAt,
        now,
      );

    const list = await this.listSkills(userId);
    const saved = list.find((s) => s.normalizedName === normalized);
    if (!saved) throw new Error('Skill save failed');
    return saved;
  }

  async deleteSkill(userId: string, skillId: string): Promise<void> {
    this.db.prepare('DELETE FROM skills WHERE id = ? AND user_id = ?').run(skillId, userId);
  }

  async listSkillEvidence(userId: string): Promise<SkillEvidenceRecord[]> {
    const rows = this.db
      .prepare('SELECT * FROM skill_evidence WHERE user_id = ? ORDER BY recorded_at DESC')
      .all(userId) as Record<string, unknown>[];
    return rows.map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      skillId: String(r.skill_id),
      evidenceType: r.evidence_type as SkillEvidenceRecord['evidenceType'],
      summary: String(r.summary),
      referenceUrl: r.reference_url ? String(r.reference_url) : undefined,
      confidence: Number(r.confidence),
      recordedAt: String(r.recorded_at),
    }));
  }

  async addSkillEvidence(
    userId: string,
    ev: Omit<SkillEvidenceRecord, 'id' | 'userId' | 'recordedAt'>,
  ): Promise<SkillEvidenceRecord> {
    const id = crypto.randomUUID();
    const recordedAt = new Date().toISOString();
    this.db
      .prepare(
        'INSERT INTO skill_evidence (id, user_id, skill_id, evidence_type, summary, reference_url, confidence, recorded_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      )
      .run(id, userId, ev.skillId, ev.evidenceType, ev.summary, ev.referenceUrl || null, ev.confidence, recordedAt);
    return { id, userId, recordedAt, ...ev };
  }

  async saveExploration(userId: string, result: DiscoverExplorationResult): Promise<DiscoverExplorationResult> {
    this.db
      .prepare('INSERT INTO career_explorations (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)')
      .run(result.id, userId, JSON.stringify(result), result.createdAt);
    return result;
  }

  async listExplorations(userId: string): Promise<DiscoverExplorationResult[]> {
    const rows = this.db
      .prepare('SELECT payload FROM career_explorations WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as DiscoverExplorationResult);
  }

  async createTargetGoal(userId: string, goal: Omit<TargetGoal, 'id' | 'userId' | 'createdAt'>): Promise<TargetGoal> {
    const full: TargetGoal = {
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
      ...goal,
    };
    this.db
      .prepare('INSERT INTO target_goals (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)')
      .run(full.id, userId, JSON.stringify(full), full.createdAt);
    return full;
  }

  async listTargetGoals(userId: string): Promise<TargetGoal[]> {
    const rows = this.db
      .prepare('SELECT payload FROM target_goals WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as TargetGoal);
  }

  async saveJDAnalysis(userId: string, contentHash: string, analysis: JDAnalysis): Promise<JDAnalysis> {
    this.db
      .prepare('INSERT INTO jd_analyses (id, user_id, target_goal_id, content_hash, payload, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(analysis.id, userId, analysis.targetGoalId, contentHash, JSON.stringify(analysis), analysis.analyzedAt);
    return analysis;
  }

  async listJDAnalyses(userId: string): Promise<JDAnalysis[]> {
    const rows = this.db
      .prepare('SELECT payload FROM jd_analyses WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as JDAnalysis);
  }

  async saveGapAnalysis(userId: string, gap: GapAnalysis): Promise<GapAnalysis> {
    this.db
      .prepare('INSERT INTO gap_analyses (id, user_id, target_goal_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(gap.id, userId, gap.targetGoalId, JSON.stringify(gap), gap.createdAt);
    return gap;
  }

  async listGapAnalyses(userId: string): Promise<GapAnalysis[]> {
    const rows = this.db
      .prepare('SELECT payload FROM gap_analyses WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as GapAnalysis);
  }

  async saveProjectRecommendations(
    userId: string,
    targetGoalId: string,
    items: ProjectRecommendation[],
  ): Promise<ProjectRecommendation[]> {
    this.db.prepare('DELETE FROM project_recommendations WHERE user_id = ? AND target_goal_id = ?').run(userId, targetGoalId);
    const now = new Date().toISOString();
    for (const item of items) {
      this.db
        .prepare('INSERT INTO project_recommendations (id, user_id, target_goal_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
        .run(item.id, userId, targetGoalId, JSON.stringify(item), now);
    }
    return items;
  }

  async listProjectRecommendations(userId: string): Promise<ProjectRecommendation[]> {
    const rows = this.db
      .prepare('SELECT payload FROM project_recommendations WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as ProjectRecommendation);
  }

  async saveAssessmentAttempt(userId: string, attempt: AssessmentAttempt): Promise<AssessmentAttempt> {
    this.db
      .prepare('INSERT INTO assessment_attempts (id, user_id, payload, completed_at) VALUES (?, ?, ?, ?)')
      .run(attempt.id, userId, JSON.stringify(attempt), attempt.completedAt);
    return attempt;
  }

  async listAssessmentAttempts(userId: string): Promise<AssessmentAttempt[]> {
    const rows = this.db
      .prepare('SELECT payload FROM assessment_attempts WHERE user_id = ? ORDER BY completed_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as AssessmentAttempt);
  }

  async saveRoadmap(userId: string, roadmap: RoadmapPlan): Promise<RoadmapPlan> {
    this.db
      .prepare(
        `INSERT INTO roadmaps (id, user_id, target_goal_id, payload, updated_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, updated_at = excluded.updated_at, target_goal_id = excluded.target_goal_id`,
      )
      .run(roadmap.id, userId, roadmap.targetGoalId, JSON.stringify(roadmap), roadmap.updatedAt);
    return roadmap;
  }

  async getLatestRoadmap(userId: string): Promise<RoadmapPlan | null> {
    const row = this.db
      .prepare('SELECT payload FROM roadmaps WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(userId) as { payload: string } | undefined;
    return row ? (JSON.parse(row.payload) as RoadmapPlan) : null;
  }

  async listRoadmaps(userId: string): Promise<RoadmapPlan[]> {
    const rows = this.db
      .prepare('SELECT payload FROM roadmaps WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as RoadmapPlan);
  }

  async updateRoadmapTaskStatus(
    userId: string,
    roadmapId: string,
    taskId: string,
    status: 'todo' | 'in_progress' | 'done' | 'skipped',
  ): Promise<RoadmapPlan | null> {
    const row = this.db
      .prepare('SELECT payload FROM roadmaps WHERE id = ? AND user_id = ?')
      .get(roadmapId, userId) as { payload: string } | undefined;
    if (!row) return null;
    const roadmap = JSON.parse(row.payload) as RoadmapPlan;
    let changed = false;
    for (const stage of roadmap.stages) {
      for (const task of stage.tasks) {
        if (task.id === taskId) {
          task.status = status;
          changed = true;
        }
      }
    }
    if (!changed) return null;
    roadmap.updatedAt = new Date().toISOString();
    await this.saveRoadmap(userId, roadmap);
    return roadmap;
  }

  async createPortfolioItem(
    userId: string,
    item: Omit<PortfolioItem, 'id' | 'userId' | 'createdAt' | 'updatedAt'>,
  ): Promise<PortfolioItem> {
    const now = new Date().toISOString();
    const full: PortfolioItem = {
      id: crypto.randomUUID(),
      userId,
      createdAt: now,
      updatedAt: now,
      ...item,
    };
    this.db
      .prepare('INSERT INTO portfolio_items (id, user_id, payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?)')
      .run(full.id, userId, JSON.stringify(full), now, now);
    return full;
  }

  async updatePortfolioItem(userId: string, id: string, patch: Partial<PortfolioItem>): Promise<PortfolioItem | null> {
    const row = this.db
      .prepare('SELECT payload FROM portfolio_items WHERE id = ? AND user_id = ?')
      .get(id, userId) as { payload: string } | undefined;
    if (!row) return null;
    const current = JSON.parse(row.payload) as PortfolioItem;
    const updated: PortfolioItem = { ...current, ...patch, id: current.id, userId, updatedAt: new Date().toISOString() };
    this.db
      .prepare('UPDATE portfolio_items SET payload = ?, updated_at = ? WHERE id = ? AND user_id = ?')
      .run(JSON.stringify(updated), updated.updatedAt, id, userId);
    return updated;
  }

  async listPortfolioItems(userId: string): Promise<PortfolioItem[]> {
    const rows = this.db
      .prepare('SELECT payload FROM portfolio_items WHERE user_id = ? ORDER BY updated_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as PortfolioItem);
  }

  async deletePortfolioItem(userId: string, id: string): Promise<void> {
    this.db.prepare('DELETE FROM portfolio_items WHERE id = ? AND user_id = ?').run(id, userId);
  }

  async saveInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession> {
    this.db
      .prepare('INSERT INTO interview_sessions (id, user_id, payload, created_at) VALUES (?, ?, ?, ?)')
      .run(session.id, userId, JSON.stringify(session), session.createdAt);
    return session;
  }

  async listInterviewSessions(userId: string): Promise<InterviewSession[]> {
    const rows = this.db
      .prepare('SELECT payload FROM interview_sessions WHERE user_id = ? ORDER BY created_at DESC')
      .all(userId) as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as InterviewSession);
  }

  async updateInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession> {
    this.db
      .prepare('UPDATE interview_sessions SET payload = ? WHERE id = ? AND user_id = ?')
      .run(JSON.stringify(session), session.id, userId);
    return session;
  }

  async getOrCreateChatThread(userId: string): Promise<ChatThreadBundle> {
    let row = this.db
      .prepare('SELECT * FROM chat_threads WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1')
      .get(userId) as Record<string, unknown> | undefined;

    if (!row) {
      const id = crypto.randomUUID();
      const now = new Date().toISOString();
      this.db
        .prepare('INSERT INTO chat_threads (id, user_id, title, summary, summarized_message_count, updated_at) VALUES (?, ?, ?, ?, 0, ?)')
        .run(id, userId, 'PATHFINDER Career Coach', '', now);
      row = this.db.prepare('SELECT * FROM chat_threads WHERE id = ?').get(id) as Record<string, unknown>;
    }

    const threadId = String(row.id);
    const msgRows = this.db
      .prepare('SELECT payload FROM chat_messages WHERE thread_id = ? AND user_id = ? ORDER BY created_at ASC')
      .all(threadId, userId) as { payload: string }[];

    return {
      threadId,
      title: String(row.title),
      summary: String(row.summary || ''),
      summarizedMessageCount: Number(row.summarized_message_count || 0),
      messages: msgRows.map((m) => JSON.parse(m.payload) as ChatMessageRecord),
    };
  }

  async appendChatMessage(
    userId: string,
    threadId: string,
    message: Omit<ChatMessageRecord, 'id' | 'createdAt'>,
  ): Promise<ChatMessageRecord> {
    const full: ChatMessageRecord = {
      id: crypto.randomUUID(),
      createdAt: new Date().toISOString(),
      ...message,
      threadId,
    };
    this.db
      .prepare('INSERT INTO chat_messages (id, thread_id, user_id, payload, created_at) VALUES (?, ?, ?, ?, ?)')
      .run(full.id, threadId, userId, JSON.stringify(full), full.createdAt);
    this.db.prepare('UPDATE chat_threads SET updated_at = ? WHERE id = ? AND user_id = ?').run(full.createdAt, threadId, userId);
    return full;
  }

  async updateChatSummary(userId: string, threadId: string, summary: string, count: number): Promise<void> {
    this.db
      .prepare('UPDATE chat_threads SET summary = ?, summarized_message_count = ?, updated_at = ? WHERE id = ? AND user_id = ?')
      .run(summary, count, new Date().toISOString(), threadId, userId);
  }

  async listCachedOpportunities(): Promise<OpportunityItem[]> {
    const rows = this.db.prepare('SELECT payload FROM opportunities ORDER BY last_checked_at DESC').all() as { payload: string }[];
    return rows.map((r) => JSON.parse(r.payload) as OpportunityItem);
  }

  async saveCachedOpportunities(items: OpportunityItem[]): Promise<void> {
    for (const item of items) {
      this.db
        .prepare(
          'INSERT INTO opportunities (id, payload, last_checked_at) VALUES (?, ?, ?) ON CONFLICT(id) DO UPDATE SET payload = excluded.payload, last_checked_at = excluded.last_checked_at',
        )
        .run(item.id, JSON.stringify(item), item.lastCheckedAt);
    }
  }

  async getAIUsage(userId: string, dateStr: string): Promise<{ user: UsageSnapshot; globalRequests: number }> {
    const row = this.db
      .prepare('SELECT request_count, token_count, last_request_at FROM ai_usage WHERE user_id = ? AND usage_date = ?')
      .get(userId, dateStr) as Record<string, unknown> | undefined;

    const globalRow = this.db
      .prepare('SELECT COALESCE(SUM(request_count), 0) AS total FROM ai_usage WHERE usage_date = ?')
      .get(dateStr) as { total: number };

    return {
      user: {
        requestsToday: row ? Number(row.request_count) : 0,
        tokensToday: row ? Number(row.token_count) : 0,
        lastRequestAtMs: row ? Date.parse(String(row.last_request_at)) || 0 : 0,
      },
      globalRequests: Number(globalRow?.total || 0),
    };
  }

  async incrementAIUsage(userId: string, dateStr: string, tokensUsed: number): Promise<void> {
    const now = new Date().toISOString();
    this.db
      .prepare(
        `INSERT INTO ai_usage (user_id, usage_date, request_count, token_count, last_request_at)
         VALUES (?, ?, 1, ?, ?)
         ON CONFLICT(user_id, usage_date) DO UPDATE SET
           request_count = ai_usage.request_count + 1,
           token_count = ai_usage.token_count + excluded.token_count,
           last_request_at = excluded.last_request_at`,
      )
      .run(userId, dateStr, tokensUsed, now);
  }

  async getAICache<T>(cacheKey: string): Promise<T | null> {
    const now = new Date().toISOString();
    const row = this.db
      .prepare('SELECT payload FROM ai_cache WHERE cache_key = ? AND expires_at > ?')
      .get(cacheKey, now) as { payload: string } | undefined;
    return row ? (JSON.parse(row.payload) as T) : null;
  }

  async setAICache(cacheKey: string, taskType: string, model: string, payload: unknown): Promise<void> {
    const now = new Date();
    const expires = new Date(now.getTime() + 14 * 24 * 60 * 60 * 1000);
    this.db
      .prepare(
        `INSERT INTO ai_cache (cache_key, task_type, model, payload, created_at, expires_at)
         VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(cache_key) DO UPDATE SET payload = excluded.payload, model = excluded.model, expires_at = excluded.expires_at`,
      )
      .run(cacheKey, taskType, model, JSON.stringify(payload), now.toISOString(), expires.toISOString());
  }
}
