# PATHFINDER — Architecture & Implementation Plan

> Tagline: **"Career clarity, backed by evidence."**
> Target: UnsaidTalks Hackathon ("AI-Powered Career Development Platform", 29 Nov 2026)

## 1. Core Product Thesis & Dual-Score Optimization

PATHFINDER bridges the gap between wanting a career and seeing the concrete **evidence, skills, projects, and ordered steps** required to earn it.

We optimize simultaneously for the written PDF scoring rubric (Problem 15%, Functionality 25%, AI Integration 20%, UI/UX 15%, Innovation 10%, Working Demo 15%) and the kickoff livestream priorities (Impact/Relevance 50%, UI/UX 30%, Technical 20%):

- **Impact & Innovation (Hero):** **Target Lab** — paste a role/company, raw job description, or URL → SSRF-safe extraction into validated requirement schema → requirement-vs-evidence matrix (`Strong / Partial / Gap / Unassessed`) → provenance-labelled, role-specific project recommendations → feeds directly into Roadmap, Portfolio, and Interview Prep.
- **Two Distinct Journeys from Landing Onward:**
  - **DISCOVER (Sunrise palette — warm apricot/terracotta):** Progressive exploratory discovery for uncertain students/changers (Class 12, UG, career pivoters). Returns career families + specific roles grounded in explicit user inputs, trade-offs, low-cost "try it" experiments, side-by-side comparison, and editable `inferred` skills from hobbies/activities.
  - **ADVANCE (Indigo-to-Teal palette):** Target role/company setup → Target Lab → adaptive skill assessment → gap analysis → free-first roadmap → research-backed projects → portfolio → opportunities → practice interview prep.
- **Multi-domain with Honest Depth:** Deepest curated taxonomy, skill dependencies, assessments, and verified free resources across **18 Technology roles** (software, data/AI, cybersecurity incl. GRC, embedded/electronics, cloud/DevOps, product/UX), plus **6 honestly labelled lighter-coverage roles** across Commerce, Business/Management, Science, and Healthcare-Technology.

## 2. Verified Zero-Cost Stack

| Layer | Choice | Justification & Verified Free Tier |
|---|---|---|
| Frontend | React + TypeScript + Vite + Tailwind CSS + Lucide + Framer Motion (light) | Fast SPA, clean component tokens ("Dusk Paper"), WCAG AA accessible, zero licensing cost |
| Backend API | TypeScript handlers (`server/`) exposed via Vercel Serverless (`/api/[...path].ts`) + local Node HTTP server | Same-origin `/api/*` (zero CORS friction), Node 24 native runtime (DNS/IP SSRF guard, HTML parsing, Zod), 300s max duration on Vercel Hobby |
| Database & Auth | Supabase Postgres + Auth + Row-Level Security (`supabase/migrations/`) + `node:sqlite` local adapter | Production: RLS enforces `auth.uid() = user_id`, 500 MB DB, 50k MAU free. Local/CI adapter (`node:sqlite`) uses identical relational contract for offline/zero-secret automated testing |
| Primary AI | Groq API (`AI_PROVIDER=groq`) | Fast LPU inference + `json_schema` structured outputs; `openai/gpt-oss-120b` (synthesis), `openai/gpt-oss-20b` (fast extraction/summaries), fallback configurable via env |
| Abuse & Quota | Per-user + global Postgres/SQLite quota counters, SHA-256 `ai_cache`, optional Cloudflare Turnstile | Protects shared developer Groq free quota (1,000 RPD / 30 RPM); graceful fallback to `Rule-based (no AI)` |
| Opportunities | Cached Remotive + Arbeitnow public feeds (≤4 req/day TTL) + Curated official portal fallback | ToS-compliant attribution links; honest fallback when live API doesn't cover region/domain |

## 3. Data Model Summary

Tables (full DDL + RLS in `supabase/migrations/001_initial_schema.sql`):
- Identity & Profile: `profiles`, `education`, `skills` (`evidence_status`, `source`, `confidence`, `verified_at`), `skill_evidence`, `experiences`, `projects`, `certificates`, `preferences`, `career_explorations`
- Curated Catalog: `roles` (`coverage_depth`), `role_skills` (`importance`, `target_level`, `prerequisites`)
- Target Lab & Assessment: `target_goals`, `jd_analyses` (cached by normalized SHA-256), `gap_analyses`, `assessments`, `assessment_items`, `assessment_attempts`
- Execution & Growth: `roadmaps`, `roadmap_stages`, `roadmap_tasks` (`status`, `rationale`, `dependencies`), `project_recommendations`, `portfolio_items`, `opportunities`, `interview_sessions`
- AI Context & Governance: `chat_threads`, `chat_messages`, `chat_summaries`, `ai_usage`, `ai_cache`

## 4. Key Engineering & AI Safety Invariants

1. **Zero Secret Exposure:** `GROQ_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` never leave `server/`. `.env.example` holds placeholders only; pre-commit secret scan runs before commit/deploy.
2. **No Fabricated Metrics or Claims:** Readiness is never shown as an opaque score; we show evidence coverage (`X of Y required skills evidenced`) and a documented, hover-explained Evidence Coverage Index. Inferred skills are explicitly tagged and editable/removable.
3. **Provenance Badge Everywhere:** Every AI-adjacent surface tags outputs as `Verified source`, `Public job description`, `Industry-level expectation`, `Curated PATHFINDER data`, `AI-generated suggestion`, or `Rule-based (no AI)`.
4. **Prompt-Injection & SSRF Hygiene:** All pasted JDs and fetched URLs are sanitized, wrapped in untrusted-data boundaries, validated with Zod, and fetched only after strict public-IP/scheme/size/timeout validation.
5. **Graceful Degradation:** With `AI_ENABLED=false`, HTTP 429, or timeouts, every core workflow falls back deterministically (`Rule-based (no AI)`), keeping user state intact.

## 5. Identified Risks & Mitigations

- **Supabase 7-day inactivity pause:** Mitigated with documented keep-alive GitHub Action + manual resume steps in `README.md` and `docs/free-tier-notes.md`.
- **Groq free-tier TPM (8k) / RPD (1k) exhaustion:** Mitigated with compact retrieved context, SHA-256 `ai_cache`, dual-model routing (`gpt-oss-20b` vs `120b`), per-user daily caps, and instant rule-based fallback.
- **Job URL scraping blocks (LinkedIn/Workday JS SPAs):** Mitigated with SSRF-safe server fetch + honest UI prompt to paste JD text directly when blocked or JS-rendered.
- **Vercel Hobby non-commercial clause:** Documented explicitly; Cloudflare Pages/Workers documented as commercial-safe target if monetized later.
