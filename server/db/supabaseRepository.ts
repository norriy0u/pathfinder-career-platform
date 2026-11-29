import crypto from 'node:crypto';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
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
import { normalizeSupabaseUrl } from '../config/env.js';
import type { UsageSnapshot } from '../ai/rateLimit.js';
import { normalizeSkillName } from '../domain/gapEngine.js';
import type { ChatThreadBundle, StorageRepository, UserExportPayload } from './types.js';

/**
 * Supabase Postgres Repository.
 * User-scoped queries execute with the user's access token so Postgres RLS (`auth.uid() = user_id`)
 * strictly isolates tenant data at the database layer.
 */
export class SupabaseRepository implements StorageRepository {
  readonly mode = 'supabase' as const;
  private supabaseUrl: string;
  private supabaseAnonKey: string;
  private serviceKey: string;
  private userAccessToken?: string;

  constructor(params: {
    supabaseUrl: string;
    supabaseAnonKey: string;
    serviceRoleKey?: string;
    userAccessToken?: string;
  }) {
    this.supabaseUrl = normalizeSupabaseUrl(params.supabaseUrl);
    this.supabaseAnonKey = params.supabaseAnonKey;
    this.serviceKey = params.serviceRoleKey || '';
    this.userAccessToken = params.userAccessToken;
  }

  private userClient(): SupabaseClient {
    return createClient(this.supabaseUrl, this.supabaseAnonKey, {
      global: this.userAccessToken
        ? { headers: { Authorization: `Bearer ${this.userAccessToken}` } }
        : undefined,
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private serverClient(): SupabaseClient {
    const key = this.serviceKey || this.supabaseAnonKey;
    return createClient(this.supabaseUrl, key, {
      global:
        !this.serviceKey && this.userAccessToken
          ? { headers: { Authorization: `Bearer ${this.userAccessToken}` } }
          : undefined,
      auth: { persistSession: false, autoRefreshToken: false },
    });
  }

  private mapProfile(row: Record<string, unknown>): UserProfile {
    return {
      id: String(row.id),
      email: String(row.email),
      fullName: String(row.full_name || ''),
      journeyMode: row.journey_mode === 'discover' ? 'discover' : 'advance',
      stageLabel: String(row.stage_label || 'Undergraduate'),
      location: String(row.location || ''),
      bio: String(row.bio || ''),
      hobbies: (row.hobbies as string[]) || [],
      interests: (row.interests as string[]) || [],
      learningPreferences: (row.learning_preferences as string[]) || [],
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

  async ensureProfile(params: {
    userId: string;
    email: string;
    fullName?: string;
    journeyMode?: 'discover' | 'advance';
    isDemoAccount?: boolean;
  }): Promise<UserProfile> {
    const existing = await this.getProfile(params.userId);
    if (existing) return existing;

    const { data, error } = await this.userClient()
      .from('profiles')
      .insert({
        id: params.userId,
        email: params.email,
        full_name: params.fullName || '',
        journey_mode: params.journeyMode || 'advance',
        is_demo_account: Boolean(params.isDemoAccount),
      })
      .select()
      .single();

    if (error || !data) throw new Error(`Supabase ensureProfile failed: ${error?.message || 'unknown'}`);
    return this.mapProfile(data);
  }

  async getProfile(userId: string): Promise<UserProfile | null> {
    const { data } = await this.userClient().from('profiles').select('*').eq('id', userId).maybeSingle();
    return data ? this.mapProfile(data) : null;
  }

  async updateProfile(userId: string, patch: Partial<UserProfile>): Promise<UserProfile> {
    const dbPatch: Record<string, unknown> = { updated_at: new Date().toISOString() };
    if (patch.fullName !== undefined) dbPatch.full_name = patch.fullName;
    if (patch.journeyMode !== undefined) dbPatch.journey_mode = patch.journeyMode;
    if (patch.stageLabel !== undefined) dbPatch.stage_label = patch.stageLabel;
    if (patch.location !== undefined) dbPatch.location = patch.location;
    if (patch.bio !== undefined) dbPatch.bio = patch.bio;
    if (patch.hobbies !== undefined) dbPatch.hobbies = patch.hobbies;
    if (patch.interests !== undefined) dbPatch.interests = patch.interests;
    if (patch.learningPreferences !== undefined) dbPatch.learning_preferences = patch.learningPreferences;
    if (patch.weeklyHours !== undefined) dbPatch.weekly_hours = patch.weeklyHours;
    if (patch.budgetPreference !== undefined) dbPatch.budget_preference = patch.budgetPreference;
    if (patch.timelineWeeks !== undefined) dbPatch.timeline_weeks = patch.timelineWeeks;
    if (patch.constraints !== undefined) dbPatch.constraints = patch.constraints;
    if (patch.longTermGoal !== undefined) dbPatch.long_term_goal = patch.longTermGoal;
    if (patch.onboardingStep !== undefined) dbPatch.onboarding_step = patch.onboardingStep;
    if (patch.onboardingCompleted !== undefined) dbPatch.onboarding_completed = patch.onboardingCompleted;

    const { data, error } = await this.userClient()
      .from('profiles')
      .update(dbPatch)
      .eq('id', userId)
      .select()
      .single();

    if (error || !data) throw new Error(`Supabase updateProfile failed: ${error?.message || 'unknown'}`);
    return this.mapProfile(data);
  }

  async deleteUserAccount(userId: string): Promise<void> {
    await this.userClient().from('profiles').delete().eq('id', userId);
    if (this.serviceKey) {
      await this.serverClient().auth.admin.deleteUser(userId).catch(() => null);
    }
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
    const { data } = await this.userClient().from('education').select('*').eq('user_id', userId);
    return (data || []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      level: String(r.level),
      degree: String(r.degree),
      institution: String(r.institution),
      yearLabel: String(r.year_label),
      stream: String(r.stream),
      coursework: (r.coursework as string[]) || [],
    }));
  }

  async addEducation(userId: string, record: Omit<EducationRecord, 'id' | 'userId'>): Promise<EducationRecord> {
    const { data, error } = await this.userClient()
      .from('education')
      .insert({
        user_id: userId,
        level: record.level,
        degree: record.degree,
        institution: record.institution,
        year_label: record.yearLabel,
        stream: record.stream,
        coursework: record.coursework,
      })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'addEducation failed');
    return { id: String(data.id), userId, ...record };
  }

  async deleteEducation(userId: string, id: string): Promise<void> {
    await this.userClient().from('education').delete().eq('id', id).eq('user_id', userId);
  }

  async listExperiences(userId: string): Promise<ExperienceRecord[]> {
    const { data } = await this.userClient().from('experiences').select('*').eq('user_id', userId);
    return (data || []).map((r) => ({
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
    const { data, error } = await this.userClient()
      .from('experiences')
      .insert({ user_id: userId, ...record })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'addExperience failed');
    return { id: String(data.id), userId, ...record };
  }

  async deleteExperience(userId: string, id: string): Promise<void> {
    await this.userClient().from('experiences').delete().eq('id', id).eq('user_id', userId);
  }

  async listCertificates(userId: string): Promise<CertificateRecord[]> {
    const { data } = await this.userClient().from('certificates').select('*').eq('user_id', userId);
    return (data || []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      title: String(r.title),
      issuer: String(r.issuer),
      issuedDate: String(r.issued_date),
      credentialUrl: r.credential_url ? String(r.credential_url) : undefined,
    }));
  }

  async addCertificate(userId: string, record: Omit<CertificateRecord, 'id' | 'userId'>): Promise<CertificateRecord> {
    const { data, error } = await this.userClient()
      .from('certificates')
      .insert({
        user_id: userId,
        title: record.title,
        issuer: record.issuer,
        issued_date: record.issuedDate,
        credential_url: record.credentialUrl || null,
      })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'addCertificate failed');
    return { id: String(data.id), userId, ...record };
  }

  async deleteCertificate(userId: string, id: string): Promise<void> {
    await this.userClient().from('certificates').delete().eq('id', id).eq('user_id', userId);
  }

  async getPreferences(userId: string): Promise<UserPreferences> {
    const { data } = await this.userClient().from('preferences').select('*').eq('user_id', userId).maybeSingle();
    if (!data) {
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
    return {
      userId,
      preferredRoles: (data.preferred_roles as string[]) || [],
      preferredIndustries: (data.preferred_industries as string[]) || [],
      preferredCompanies: (data.preferred_companies as string[]) || [],
      preferredLocations: (data.preferred_locations as string[]) || [],
      workEnvironment: data.work_environment as UserPreferences['workEnvironment'],
      workStyleTags: (data.work_style_tags as string[]) || [],
      mobility: data.mobility as UserPreferences['mobility'],
      salaryExpectation: String(data.salary_expectation || ''),
    };
  }

  async upsertPreferences(userId: string, prefs: Partial<UserPreferences>): Promise<UserPreferences> {
    const cur = await this.getPreferences(userId);
    const merged: UserPreferences = { ...cur, ...prefs, userId };
    await this.userClient().from('preferences').upsert({
      user_id: userId,
      preferred_roles: merged.preferredRoles,
      preferred_industries: merged.preferredIndustries,
      preferred_companies: merged.preferredCompanies,
      preferred_locations: merged.preferredLocations,
      work_environment: merged.workEnvironment,
      work_style_tags: merged.workStyleTags,
      mobility: merged.mobility,
      salary_expectation: merged.salaryExpectation,
      updated_at: new Date().toISOString(),
    });
    return merged;
  }

  async listSkills(userId: string): Promise<UserSkill[]> {
    const { data } = await this.userClient()
      .from('skills')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    return (data || []).map((r) => ({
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

    const { data, error } = await this.userClient()
      .from('skills')
      .upsert(
        {
          user_id: userId,
          name: skill.name.trim(),
          normalized_name: normalized,
          category: skill.category,
          level: skill.level,
          evidence_status: skill.evidenceStatus,
          source: skill.source,
          confidence: skill.confidence,
          verified_at: verifiedAt,
          notes: skill.notes || '',
          updated_at: now,
        },
        { onConflict: 'user_id,normalized_name' },
      )
      .select()
      .single();

    if (error || !data) throw new Error(error?.message || 'upsertSkill failed');
    return {
      id: String(data.id),
      userId: String(data.user_id),
      name: String(data.name),
      normalizedName: String(data.normalized_name),
      category: data.category,
      level: data.level,
      evidenceStatus: data.evidence_status,
      source: String(data.source),
      confidence: Number(data.confidence),
      verifiedAt: data.verified_at ? String(data.verified_at) : undefined,
      notes: String(data.notes || ''),
      createdAt: String(data.created_at),
      updatedAt: String(data.updated_at),
    };
  }

  async deleteSkill(userId: string, skillId: string): Promise<void> {
    await this.userClient().from('skills').delete().eq('id', skillId).eq('user_id', userId);
  }

  async listSkillEvidence(userId: string): Promise<SkillEvidenceRecord[]> {
    const { data } = await this.userClient()
      .from('skill_evidence')
      .select('*')
      .eq('user_id', userId)
      .order('recorded_at', { ascending: false });
    return (data || []).map((r) => ({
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
    const { data, error } = await this.userClient()
      .from('skill_evidence')
      .insert({
        user_id: userId,
        skill_id: ev.skillId,
        evidence_type: ev.evidenceType,
        summary: ev.summary,
        reference_url: ev.referenceUrl || null,
        confidence: ev.confidence,
      })
      .select()
      .single();
    if (error || !data) throw new Error(error?.message || 'addSkillEvidence failed');
    return {
      id: String(data.id),
      userId,
      recordedAt: String(data.recorded_at),
      ...ev,
    };
  }

  async saveExploration(userId: string, result: DiscoverExplorationResult): Promise<DiscoverExplorationResult> {
    await this.userClient().from('career_explorations').insert({
      id: result.id,
      user_id: userId,
      input_payload: result.input,
      result_payload: result,
      created_at: result.createdAt,
    });
    return result;
  }

  async listExplorations(userId: string): Promise<DiscoverExplorationResult[]> {
    const { data } = await this.userClient()
      .from('career_explorations')
      .select('result_payload')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data || []).map((r) => r.result_payload as DiscoverExplorationResult);
  }

  async createTargetGoal(userId: string, goal: Omit<TargetGoal, 'id' | 'userId' | 'createdAt'>): Promise<TargetGoal> {
    const full: TargetGoal = {
      id: crypto.randomUUID(),
      userId,
      createdAt: new Date().toISOString(),
      ...goal,
    };
    const { error } = await this.userClient().from('target_goals').insert({
      id: full.id,
      user_id: userId,
      role_id: goal.roleId || null,
      role_title: goal.roleTitle,
      company_name: goal.companyName || null,
      industry: goal.industry || null,
      input_type: goal.inputType,
      source_url: goal.sourceUrl || null,
      raw_jd_text: goal.rawJdText || null,
      is_primary: goal.isPrimary,
      created_at: full.createdAt,
    });
    if (error) throw new Error(error.message);
    return full;
  }

  async listTargetGoals(userId: string): Promise<TargetGoal[]> {
    const { data } = await this.userClient()
      .from('target_goals')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data || []).map((r) => ({
      id: String(r.id),
      userId: String(r.user_id),
      roleId: r.role_id ? String(r.role_id) : undefined,
      roleTitle: String(r.role_title),
      companyName: r.company_name ? String(r.company_name) : undefined,
      industry: r.industry ? String(r.industry) : undefined,
      inputType: r.input_type as TargetGoal['inputType'],
      sourceUrl: r.source_url ? String(r.source_url) : undefined,
      rawJdText: r.raw_jd_text ? String(r.raw_jd_text) : undefined,
      isPrimary: Boolean(r.is_primary),
      createdAt: String(r.created_at),
    }));
  }

  async saveJDAnalysis(userId: string, contentHash: string, analysis: JDAnalysis): Promise<JDAnalysis> {
    const { error } = await this.userClient().from('jd_analyses').insert({
      id: analysis.id,
      user_id: userId,
      target_goal_id: analysis.targetGoalId,
      content_hash: contentHash,
      payload: analysis,
      created_at: analysis.analyzedAt,
    });
    if (error) throw new Error(`saveJDAnalysis failed: ${error.message}`);
    return analysis;
  }

  async listJDAnalyses(userId: string): Promise<JDAnalysis[]> {
    const { data, error } = await this.userClient()
      .from('jd_analyses')
      .select('payload')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(`listJDAnalyses failed: ${error.message}`);
    return (data || []).map((r) => r.payload as JDAnalysis);
  }

  async saveGapAnalysis(userId: string, gap: GapAnalysis): Promise<GapAnalysis> {
    const { error } = await this.userClient().from('gap_analyses').insert({
      id: gap.id,
      user_id: userId,
      target_goal_id: gap.targetGoalId,
      jd_analysis_id: gap.jdAnalysisId,
      payload: gap,
      created_at: gap.createdAt,
    });
    if (error) throw new Error(`saveGapAnalysis failed: ${error.message}`);
    return gap;
  }

  async listGapAnalyses(userId: string): Promise<GapAnalysis[]> {
    const { data, error } = await this.userClient()
      .from('gap_analyses')
      .select('payload')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    if (error) throw new Error(`listGapAnalyses failed: ${error.message}`);
    return (data || []).map((r) => r.payload as GapAnalysis);
  }

  async saveProjectRecommendations(
    userId: string,
    targetGoalId: string,
    items: ProjectRecommendation[],
  ): Promise<ProjectRecommendation[]> {
    const { error: delErr } = await this.userClient()
      .from('project_recommendations')
      .delete()
      .eq('user_id', userId)
      .eq('target_goal_id', targetGoalId);
    if (delErr) throw new Error(`saveProjectRecommendations delete failed: ${delErr.message}`);
    if (items.length > 0) {
      const { error } = await this.userClient().from('project_recommendations').insert(
        items.map((item) => ({
          id: item.id,
          user_id: userId,
          target_goal_id: targetGoalId,
          payload: item,
        })),
      );
      if (error) throw new Error(`saveProjectRecommendations insert failed: ${error.message}`);
    }
    return items;
  }

  async listProjectRecommendations(userId: string): Promise<ProjectRecommendation[]> {
    const { data } = await this.userClient()
      .from('project_recommendations')
      .select('payload')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data || []).map((r) => r.payload as ProjectRecommendation);
  }

  async saveAssessmentAttempt(userId: string, attempt: AssessmentAttempt): Promise<AssessmentAttempt> {
    const { error } = await this.userClient().from('assessment_attempts').insert({
      id: attempt.id,
      user_id: userId,
      role_id: attempt.roleId,
      role_title: attempt.roleTitle,
      payload: attempt,
      completed_at: attempt.completedAt,
    });
    if (error) throw new Error(`saveAssessmentAttempt failed: ${error.message}`);
    return attempt;
  }

  async listAssessmentAttempts(userId: string): Promise<AssessmentAttempt[]> {
    const { data } = await this.userClient()
      .from('assessment_attempts')
      .select('payload')
      .eq('user_id', userId)
      .order('completed_at', { ascending: false });
    return (data || []).map((r) => r.payload as AssessmentAttempt);
  }

  async saveRoadmap(userId: string, roadmap: RoadmapPlan): Promise<RoadmapPlan> {
    const client = this.userClient();
    const { error: mapErr } = await client.from('roadmaps').upsert({
      id: roadmap.id,
      user_id: userId,
      target_goal_id: roadmap.targetGoalId,
      role_title: roadmap.roleTitle,
      weekly_hours: roadmap.weeklyHours,
      timeline_weeks: roadmap.timelineWeeks,
      total_planned_hours: roadmap.totalPlannedHours,
      skipped_demonstrated_skills: roadmap.skippedDemonstratedSkills,
      last_diff_summary: roadmap.lastDiffSummary || null,
      provenance: roadmap.provenance,
      updated_at: roadmap.updatedAt,
    });
    if (mapErr) throw new Error(`saveRoadmap failed: ${mapErr.message}`);

    const { error: delErr } = await client
      .from('roadmap_stages')
      .delete()
      .eq('roadmap_id', roadmap.id)
      .eq('user_id', userId);
    if (delErr) throw new Error(`saveRoadmap stage cleanup failed: ${delErr.message}`);

    for (const stage of roadmap.stages) {
      const { error: stErr } = await client.from('roadmap_stages').insert({
        id: stage.id,
        roadmap_id: roadmap.id,
        user_id: userId,
        title: stage.title,
        milestone: stage.milestone,
        order_index: stage.orderIndex,
      });
      if (stErr) throw new Error(`saveRoadmap stage insert failed: ${stErr.message}`);
      if (stage.tasks.length > 0) {
        const { error: tErr } = await client.from('roadmap_tasks').insert(
          stage.tasks.map((t) => ({
            id: t.id,
            roadmap_id: roadmap.id,
            stage_id: stage.id,
            user_id: userId,
            payload: t,
            status: t.status,
            week_number: t.weekNumber,
          })),
        );
        if (tErr) throw new Error(`saveRoadmap tasks insert failed: ${tErr.message}`);
      }
    }
    return roadmap;
  }

  async getLatestRoadmap(userId: string): Promise<RoadmapPlan | null> {
    const list = await this.listRoadmaps(userId);
    return list[0] || null;
  }

  async listRoadmaps(userId: string): Promise<RoadmapPlan[]> {
    const client = this.userClient();
    const { data: maps } = await client
      .from('roadmaps')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    if (!maps || maps.length === 0) return [];

    const results: RoadmapPlan[] = [];
    for (const m of maps) {
      const { data: stages } = await client
        .from('roadmap_stages')
        .select('*')
        .eq('roadmap_id', m.id)
        .eq('user_id', userId)
        .order('order_index', { ascending: true });
      const { data: tasks } = await client
        .from('roadmap_tasks')
        .select('*')
        .eq('roadmap_id', m.id)
        .eq('user_id', userId);

      const tasksByStage = new Map<string, RoadmapPlan['stages'][number]['tasks']>();
      for (const row of tasks || []) {
        const t = row.payload as RoadmapPlan['stages'][number]['tasks'][number];
        t.status = row.status;
        const arr = tasksByStage.get(String(row.stage_id)) || [];
        arr.push(t);
        tasksByStage.set(String(row.stage_id), arr);
      }

      results.push({
        id: String(m.id),
        userId: String(m.user_id),
        targetGoalId: String(m.target_goal_id),
        roleTitle: String(m.role_title),
        weeklyHours: Number(m.weekly_hours),
        timelineWeeks: Number(m.timeline_weeks),
        totalPlannedHours: Number(m.total_planned_hours),
        skippedDemonstratedSkills: (m.skipped_demonstrated_skills as string[]) || [],
        lastDiffSummary: m.last_diff_summary ? String(m.last_diff_summary) : undefined,
        provenance: m.provenance as RoadmapPlan['provenance'],
        updatedAt: String(m.updated_at),
        stages: (stages || []).map((st) => ({
          id: String(st.id),
          title: String(st.title),
          milestone: String(st.milestone),
          orderIndex: Number(st.order_index),
          tasks: (tasksByStage.get(String(st.id)) || []).sort((a, b) => a.weekNumber - b.weekNumber),
        })),
      });
    }
    return results;
  }

  async updateRoadmapTaskStatus(
    userId: string,
    roadmapId: string,
    taskId: string,
    status: 'todo' | 'in_progress' | 'done' | 'skipped',
  ): Promise<RoadmapPlan | null> {
    const { data: taskRow } = await this.userClient()
      .from('roadmap_tasks')
      .select('payload')
      .eq('id', taskId)
      .eq('roadmap_id', roadmapId)
      .eq('user_id', userId)
      .maybeSingle();
    if (!taskRow) return null;

    const updatedPayload = { ...(taskRow.payload as Record<string, unknown>), status };
    await this.userClient()
      .from('roadmap_tasks')
      .update({ status, payload: updatedPayload })
      .eq('id', taskId)
      .eq('user_id', userId);

    await this.userClient()
      .from('roadmaps')
      .update({ updated_at: new Date().toISOString() })
      .eq('id', roadmapId)
      .eq('user_id', userId);

    const all = await this.listRoadmaps(userId);
    return all.find((r) => r.id === roadmapId) || null;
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
    await this.userClient().from('portfolio_items').insert({
      id: full.id,
      user_id: userId,
      payload: full,
      created_at: now,
      updated_at: now,
    });
    return full;
  }

  async updatePortfolioItem(userId: string, id: string, patch: Partial<PortfolioItem>): Promise<PortfolioItem | null> {
    const { data } = await this.userClient()
      .from('portfolio_items')
      .select('payload')
      .eq('id', id)
      .eq('user_id', userId)
      .maybeSingle();
    if (!data) return null;
    const updated: PortfolioItem = {
      ...(data.payload as PortfolioItem),
      ...patch,
      id,
      userId,
      updatedAt: new Date().toISOString(),
    };
    await this.userClient()
      .from('portfolio_items')
      .update({ payload: updated, updated_at: updated.updatedAt })
      .eq('id', id)
      .eq('user_id', userId);
    return updated;
  }

  async listPortfolioItems(userId: string): Promise<PortfolioItem[]> {
    const { data } = await this.userClient()
      .from('portfolio_items')
      .select('payload')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false });
    return (data || []).map((r) => r.payload as PortfolioItem);
  }

  async deletePortfolioItem(userId: string, id: string): Promise<void> {
    await this.userClient().from('portfolio_items').delete().eq('id', id).eq('user_id', userId);
  }

  async saveInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession> {
    await this.userClient().from('interview_sessions').insert({
      id: session.id,
      user_id: userId,
      target_goal_id: session.targetGoalId || null,
      payload: session,
      created_at: session.createdAt,
    });
    return session;
  }

  async listInterviewSessions(userId: string): Promise<InterviewSession[]> {
    const { data } = await this.userClient()
      .from('interview_sessions')
      .select('payload')
      .eq('user_id', userId)
      .order('created_at', { ascending: false });
    return (data || []).map((r) => r.payload as InterviewSession);
  }

  async updateInterviewSession(userId: string, session: InterviewSession): Promise<InterviewSession> {
    await this.userClient()
      .from('interview_sessions')
      .update({ payload: session })
      .eq('id', session.id)
      .eq('user_id', userId);
    return session;
  }

  async getOrCreateChatThread(userId: string): Promise<ChatThreadBundle> {
    const client = this.userClient();
    const { data: threads } = await client
      .from('chat_threads')
      .select('*')
      .eq('user_id', userId)
      .order('updated_at', { ascending: false })
      .limit(1);

    let threadId = threads?.[0]?.id as string | undefined;
    let title = threads?.[0]?.title as string | undefined;
    if (!threadId) {
      const { data: created } = await client
        .from('chat_threads')
        .insert({ user_id: userId, title: 'PATHFINDER Career Coach' })
        .select()
        .single();
      threadId = String(created!.id);
      title = String(created!.title);
    }

    const { data: sumRow } = await client
      .from('chat_summaries')
      .select('*')
      .eq('thread_id', threadId)
      .eq('user_id', userId)
      .maybeSingle();

    const { data: msgs } = await client
      .from('chat_messages')
      .select('*')
      .eq('thread_id', threadId)
      .eq('user_id', userId)
      .order('created_at', { ascending: true });

    return {
      threadId,
      title: title || 'PATHFINDER Career Coach',
      summary: sumRow ? String(sumRow.summary || '') : '',
      summarizedMessageCount: sumRow ? Number(sumRow.summarized_message_count || 0) : 0,
      messages: (msgs || []).map((m) => ({
        id: String(m.id),
        threadId: String(m.thread_id),
        role: m.role as 'user' | 'assistant',
        content: String(m.content),
        contextUsed: (m.context_used as string[]) || [],
        provenance: m.provenance as ChatMessageRecord['provenance'],
        createdAt: String(m.created_at),
      })),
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
    await this.userClient().from('chat_messages').insert({
      id: full.id,
      thread_id: threadId,
      user_id: userId,
      role: full.role,
      content: full.content,
      context_used: full.contextUsed || [],
      provenance: full.provenance || null,
      created_at: full.createdAt,
    });
    return full;
  }

  async updateChatSummary(userId: string, threadId: string, summary: string, count: number): Promise<void> {
    await this.userClient().from('chat_summaries').upsert({
      thread_id: threadId,
      user_id: userId,
      summary,
      summarized_message_count: count,
      updated_at: new Date().toISOString(),
    });
  }

  async listCachedOpportunities(): Promise<OpportunityItem[]> {
    const { data } = await this.serverClient()
      .from('opportunities')
      .select('payload')
      .order('last_checked_at', { ascending: false });
    return (data || []).map((r) => r.payload as OpportunityItem);
  }

  async saveCachedOpportunities(items: OpportunityItem[]): Promise<void> {
    if (!this.serviceKey) return;
    await this.serverClient().from('opportunities').upsert(
      items.map((item) => ({
        id: item.id,
        source_name: item.sourceName,
        payload: item,
        last_checked_at: item.lastCheckedAt,
      })),
    );
  }

  async getAIUsage(userId: string, dateStr: string): Promise<{ user: UsageSnapshot; globalRequests: number }> {
    const { data: userRow, error: userErr } = await this.userClient()
      .from('ai_usage')
      .select('request_count, token_count, last_request_at')
      .eq('user_id', userId)
      .eq('usage_date', dateStr)
      .maybeSingle();

    if (userErr) {
      throw new Error(`getAIUsage failed: ${userErr.message}`);
    }

    let globalRequests = 0;
    if (this.serviceKey) {
      const { data: allRows, error: allErr } = await this.serverClient()
        .from('ai_usage')
        .select('request_count')
        .eq('usage_date', dateStr);
      if (allErr) {
        throw new Error(`getAIUsage global query failed: ${allErr.message}`);
      }
      globalRequests = (allRows || []).reduce((acc, r) => acc + Number(r.request_count || 0), 0);
    }

    return {
      user: {
        requestsToday: userRow ? Number(userRow.request_count) : 0,
        tokensToday: userRow ? Number(userRow.token_count) : 0,
        lastRequestAtMs: userRow ? Date.parse(String(userRow.last_request_at)) || 0 : 0,
      },
      globalRequests,
    };
  }

  async incrementAIUsage(userId: string, dateStr: string, tokensUsed: number): Promise<void> {
    const cur = await this.getAIUsage(userId, dateStr);
    const { error } = await this.userClient().from('ai_usage').upsert(
      {
        user_id: userId,
        usage_date: dateStr,
        request_count: cur.user.requestsToday + 1,
        token_count: cur.user.tokensToday + tokensUsed,
        last_request_at: new Date().toISOString(),
      },
      { onConflict: 'user_id,usage_date' },
    );
    if (error) throw new Error(`incrementAIUsage failed: ${error.message}`);
  }

  async getAICache<T>(cacheKey: string): Promise<T | null> {
    if (!this.serviceKey) return null;
    const { data, error } = await this.serverClient()
      .from('ai_cache')
      .select('payload')
      .eq('cache_key', cacheKey)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();
    if (error) return null;
    return data ? (data.payload as T) : null;
  }

  async setAICache(cacheKey: string, taskType: string, model: string, payload: unknown): Promise<void> {
    if (!this.serviceKey) return;
    const expires = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000).toISOString();
    const { error } = await this.serverClient().from('ai_cache').upsert({
      cache_key: cacheKey,
      task_type: taskType,
      model,
      payload,
      expires_at: expires,
    });
    if (error) throw new Error(`setAICache failed: ${error.message}`);
  }
}
