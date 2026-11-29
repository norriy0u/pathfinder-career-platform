-- ==============================================================================
-- PATHFINDER — Supabase Postgres Schema & Strict Row-Level Security (RLS)
-- Compatible with PostgreSQL 15+ / Supabase Auth (`auth.uid()`)
-- ==============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- 1. Profiles (1:1 with auth.users)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL DEFAULT '',
  journey_mode TEXT NOT NULL DEFAULT 'advance' CHECK (journey_mode IN ('discover', 'advance')),
  stage_label TEXT NOT NULL DEFAULT 'Undergraduate',
  location TEXT NOT NULL DEFAULT '',
  bio TEXT NOT NULL DEFAULT '',
  hobbies JSONB NOT NULL DEFAULT '[]'::jsonb,
  interests JSONB NOT NULL DEFAULT '[]'::jsonb,
  learning_preferences JSONB NOT NULL DEFAULT '[]'::jsonb,
  weekly_hours INTEGER NOT NULL DEFAULT 8 CHECK (weekly_hours BETWEEN 1 AND 80),
  budget_preference TEXT NOT NULL DEFAULT 'free_only' CHECK (budget_preference IN ('free_only', 'low_cost', 'flexible')),
  timeline_weeks INTEGER NOT NULL DEFAULT 12 CHECK (timeline_weeks BETWEEN 1 AND 104),
  constraints TEXT NOT NULL DEFAULT '',
  long_term_goal TEXT NOT NULL DEFAULT '',
  onboarding_step INTEGER NOT NULL DEFAULT 0,
  onboarding_completed BOOLEAN NOT NULL DEFAULT FALSE,
  is_demo_account BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. Education
CREATE TABLE IF NOT EXISTS public.education (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  level TEXT NOT NULL,
  degree TEXT NOT NULL DEFAULT '',
  institution TEXT NOT NULL DEFAULT '',
  year_label TEXT NOT NULL DEFAULT '',
  stream TEXT NOT NULL DEFAULT '',
  coursework JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Skills (+ evidence_status)
CREATE TABLE IF NOT EXISTS public.skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  category TEXT NOT NULL DEFAULT 'technical' CHECK (category IN ('technical', 'non_technical', 'domain')),
  level TEXT NOT NULL DEFAULT 'beginner' CHECK (level IN ('beginner', 'intermediate', 'advanced')),
  evidence_status TEXT NOT NULL DEFAULT 'self_reported'
    CHECK (evidence_status IN ('not_assessed', 'self_reported', 'inferred', 'assessed', 'demonstrated', 'project_supported')),
  source TEXT NOT NULL DEFAULT 'User onboarding',
  confidence NUMERIC(4,2) NOT NULL DEFAULT 0.40 CHECK (confidence >= 0 AND confidence <= 1),
  verified_at TIMESTAMPTZ,
  notes TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, normalized_name)
);

-- 4. Skill Evidence Audit Log
CREATE TABLE IF NOT EXISTS public.skill_evidence (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  skill_id UUID NOT NULL REFERENCES public.skills(id) ON DELETE CASCADE,
  evidence_type TEXT NOT NULL CHECK (evidence_type IN ('assessment', 'project', 'coursework', 'certificate', 'experience', 'hobby_inference', 'self_report')),
  summary TEXT NOT NULL,
  reference_url TEXT,
  confidence NUMERIC(4,2) NOT NULL DEFAULT 0.50,
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Experiences
CREATE TABLE IF NOT EXISTS public.experiences (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('internship', 'job', 'volunteering', 'leadership')),
  title TEXT NOT NULL,
  organization TEXT NOT NULL,
  duration TEXT NOT NULL DEFAULT '',
  highlights TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. User Projects (distinct from portfolio_items / recommendations)
CREATE TABLE IF NOT EXISTS public.projects (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  tools JSONB NOT NULL DEFAULT '[]'::jsonb,
  repo_or_demo_url TEXT,
  skills_applied JSONB NOT NULL DEFAULT '[]'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. Certificates
CREATE TABLE IF NOT EXISTS public.certificates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  issuer TEXT NOT NULL,
  issued_date TEXT NOT NULL DEFAULT '',
  credential_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. Preferences
CREATE TABLE IF NOT EXISTS public.preferences (
  user_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  preferred_roles JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_industries JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_companies JSONB NOT NULL DEFAULT '[]'::jsonb,
  preferred_locations JSONB NOT NULL DEFAULT '[]'::jsonb,
  work_environment TEXT NOT NULL DEFAULT 'balanced' CHECK (work_environment IN ('people_focused', 'independent', 'balanced')),
  work_style_tags JSONB NOT NULL DEFAULT '[]'::jsonb,
  mobility TEXT NOT NULL DEFAULT 'remote_or_global' CHECK (mobility IN ('local_only', 'relocate_country', 'remote_or_global')),
  salary_expectation TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. Career Explorations (Discover)
CREATE TABLE IF NOT EXISTS public.career_explorations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  input_payload JSONB NOT NULL,
  result_payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 10. Curated Roles (Public Read-Only Catalog)
CREATE TABLE IF NOT EXISTS public.roles (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  family TEXT NOT NULL,
  domain TEXT NOT NULL,
  is_tech_role BOOLEAN NOT NULL DEFAULT TRUE,
  coverage_depth TEXT NOT NULL CHECK (coverage_depth IN ('deep', 'light')),
  payload JSONB NOT NULL,
  source TEXT NOT NULL,
  last_verified DATE NOT NULL,
  confidence TEXT NOT NULL
);

-- 11. Curated Role Skills
CREATE TABLE IF NOT EXISTS public.role_skills (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_id TEXT NOT NULL REFERENCES public.roles(id) ON DELETE CASCADE,
  skill_name TEXT NOT NULL,
  normalized_name TEXT NOT NULL,
  importance TEXT NOT NULL CHECK (importance IN ('essential', 'desirable')),
  target_level TEXT NOT NULL CHECK (target_level IN ('beginner', 'intermediate', 'advanced')),
  category TEXT NOT NULL,
  prerequisites JSONB NOT NULL DEFAULT '[]'::jsonb,
  evidence_expectation TEXT NOT NULL DEFAULT ''
);

-- 12. Target Goals
CREATE TABLE IF NOT EXISTS public.target_goals (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id TEXT REFERENCES public.roles(id) ON DELETE SET NULL,
  role_title TEXT NOT NULL,
  company_name TEXT,
  industry TEXT,
  input_type TEXT NOT NULL CHECK (input_type IN ('role_only', 'pasted_jd', 'job_url')),
  source_url TEXT,
  raw_jd_text TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 13. JD Analyses
CREATE TABLE IF NOT EXISTS public.jd_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_goal_id UUID NOT NULL REFERENCES public.target_goals(id) ON DELETE CASCADE,
  content_hash TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 14. Gap Analyses
CREATE TABLE IF NOT EXISTS public.gap_analyses (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_goal_id UUID NOT NULL REFERENCES public.target_goals(id) ON DELETE CASCADE,
  jd_analysis_id UUID NOT NULL REFERENCES public.jd_analyses(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 15. Assessments (Curated / Role Banks)
CREATE TABLE IF NOT EXISTS public.assessments (
  id TEXT PRIMARY KEY,
  role_id TEXT REFERENCES public.roles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  source TEXT NOT NULL,
  last_verified DATE NOT NULL
);

-- 16. Assessment Items
CREATE TABLE IF NOT EXISTS public.assessment_items (
  id TEXT PRIMARY KEY,
  assessment_id TEXT NOT NULL REFERENCES public.assessments(id) ON DELETE CASCADE,
  role_slug TEXT NOT NULL,
  skill_name TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('beginner', 'intermediate', 'advanced')),
  item_type TEXT NOT NULL CHECK (item_type IN ('mcq', 'scenario', 'practical_challenge', 'short_case')),
  payload JSONB NOT NULL
);

-- 17. Assessment Attempts
CREATE TABLE IF NOT EXISTS public.assessment_attempts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role_id TEXT NOT NULL,
  role_title TEXT NOT NULL,
  payload JSONB NOT NULL,
  completed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 18. Roadmaps
CREATE TABLE IF NOT EXISTS public.roadmaps (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_goal_id UUID NOT NULL REFERENCES public.target_goals(id) ON DELETE CASCADE,
  role_title TEXT NOT NULL,
  weekly_hours INTEGER NOT NULL,
  timeline_weeks INTEGER NOT NULL,
  total_planned_hours NUMERIC(6,1) NOT NULL,
  skipped_demonstrated_skills JSONB NOT NULL DEFAULT '[]'::jsonb,
  last_diff_summary TEXT,
  provenance JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 19. Roadmap Stages
CREATE TABLE IF NOT EXISTS public.roadmap_stages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  milestone TEXT NOT NULL,
  order_index INTEGER NOT NULL
);

-- 20. Roadmap Tasks
CREATE TABLE IF NOT EXISTS public.roadmap_tasks (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  roadmap_id UUID NOT NULL REFERENCES public.roadmaps(id) ON DELETE CASCADE,
  stage_id UUID NOT NULL REFERENCES public.roadmap_stages(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  status TEXT NOT NULL DEFAULT 'todo' CHECK (status IN ('todo', 'in_progress', 'done', 'skipped')),
  week_number INTEGER NOT NULL
);

-- 21. Project Recommendations
CREATE TABLE IF NOT EXISTS public.project_recommendations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_goal_id UUID REFERENCES public.target_goals(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 22. Portfolio Items
CREATE TABLE IF NOT EXISTS public.portfolio_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 23. Opportunities (cached public feeds + curated portals)
CREATE TABLE IF NOT EXISTS public.opportunities (
  id TEXT PRIMARY KEY,
  source_name TEXT NOT NULL,
  payload JSONB NOT NULL,
  last_checked_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 24. Interview Sessions
CREATE TABLE IF NOT EXISTS public.interview_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  target_goal_id UUID REFERENCES public.target_goals(id) ON DELETE SET NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 25. Chat Threads
CREATE TABLE IF NOT EXISTS public.chat_threads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  title TEXT NOT NULL DEFAULT 'Career Coaching Thread',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 26. Chat Messages
CREATE TABLE IF NOT EXISTS public.chat_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  thread_id UUID NOT NULL REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  role TEXT NOT NULL CHECK (role IN ('user', 'assistant')),
  content TEXT NOT NULL,
  context_used JSONB NOT NULL DEFAULT '[]'::jsonb,
  provenance JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 27. Chat Summaries
CREATE TABLE IF NOT EXISTS public.chat_summaries (
  thread_id UUID PRIMARY KEY REFERENCES public.chat_threads(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  summary TEXT NOT NULL DEFAULT '',
  summarized_message_count INTEGER NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 28. AI Usage (Rate Limits & Daily Quota Tracking)
CREATE TABLE IF NOT EXISTS public.ai_usage (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  usage_date DATE NOT NULL DEFAULT CURRENT_DATE,
  request_count INTEGER NOT NULL DEFAULT 0,
  token_count INTEGER NOT NULL DEFAULT 0,
  last_request_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, usage_date)
);

-- 29. AI Cache (Deterministic SHA-256 reusable results; server-managed)
CREATE TABLE IF NOT EXISTS public.ai_cache (
  cache_key TEXT PRIMARY KEY,
  task_type TEXT NOT NULL,
  model TEXT NOT NULL,
  payload JSONB NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (NOW() + INTERVAL '14 days')
);

-- ==============================================================================
-- ROW LEVEL SECURITY (RLS)
-- Users may ONLY read/write their own rows (`auth.uid() = user_id` or `id`).
-- Public catalog tables (`roles`, `role_skills`, `assessments`, `assessment_items`,
-- `opportunities`) allow read-only SELECT to authenticated/anon clients; writes
-- are restricted to service_role only.
-- ==============================================================================

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.education ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.skill_evidence ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.experiences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.certificates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.career_explorations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.target_goals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.jd_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.gap_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmaps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_stages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.roadmap_tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.project_recommendations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.interview_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_threads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.chat_summaries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_usage ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.role_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assessment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.opportunities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ai_cache ENABLE ROW LEVEL SECURITY;

-- Profiles policies
CREATE POLICY "profiles_select_own" ON public.profiles FOR SELECT USING (auth.uid() = id);
CREATE POLICY "profiles_insert_own" ON public.profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_update_own" ON public.profiles FOR UPDATE USING (auth.uid() = id) WITH CHECK (auth.uid() = id);
CREATE POLICY "profiles_delete_own" ON public.profiles FOR DELETE USING (auth.uid() = id);

-- Helper macro pattern for user-owned tables
DO $$
DECLARE
  tbl TEXT;
BEGIN
  FOREACH tbl IN ARRAY ARRAY[
    'education', 'skills', 'skill_evidence', 'experiences', 'projects',
    'certificates', 'preferences', 'career_explorations', 'target_goals',
    'jd_analyses', 'gap_analyses', 'assessment_attempts', 'roadmaps',
    'roadmap_stages', 'roadmap_tasks', 'project_recommendations',
    'portfolio_items', 'interview_sessions', 'chat_threads',
    'chat_messages', 'chat_summaries', 'ai_usage'
  ]
  LOOP
    EXECUTE format('CREATE POLICY %I ON public.%I FOR ALL USING (auth.uid() = user_id) WITH CHECK (auth.uid() = user_id);', tbl || '_owner_all', tbl);
  END LOOP;
END $$;

-- Public read-only catalog policies
CREATE POLICY "roles_public_read" ON public.roles FOR SELECT USING (TRUE);
CREATE POLICY "role_skills_public_read" ON public.role_skills FOR SELECT USING (TRUE);
CREATE POLICY "assessments_public_read" ON public.assessments FOR SELECT USING (TRUE);
CREATE POLICY "assessment_items_public_read" ON public.assessment_items FOR SELECT USING (TRUE);
CREATE POLICY "opportunities_public_read" ON public.opportunities FOR SELECT USING (TRUE);

-- ai_cache is server-only (no anon/authenticated client policy; service_role bypasses RLS)

-- Indexes for common queries
CREATE INDEX IF NOT EXISTS idx_skills_user ON public.skills(user_id);
CREATE INDEX IF NOT EXISTS idx_target_goals_user ON public.target_goals(user_id);
CREATE INDEX IF NOT EXISTS idx_jd_analyses_hash ON public.jd_analyses(content_hash);
CREATE INDEX IF NOT EXISTS idx_roadmap_tasks_roadmap ON public.roadmap_tasks(roadmap_id);
CREATE INDEX IF NOT EXISTS idx_chat_messages_thread ON public.chat_messages(thread_id, created_at);
CREATE INDEX IF NOT EXISTS idx_ai_usage_user_date ON public.ai_usage(user_id, usage_date);
