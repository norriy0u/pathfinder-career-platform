# PATHFINDER

> **Career clarity, backed by evidence.**  
> An evidence-first, multi-domain AI career development platform built for the UnsaidTalks Hackathon (*"AI-Powered Career Development Platform"*).

- **Live Deployment URL:** [https://pathfinder-career-platform-lemon.vercel.app](https://pathfinder-career-platform-lemon.vercel.app) *(Vercel Hobby + Supabase Postgres/RLS + live Groq LPU inference)*
- **Working Demo Recording (Google Drive):** `[Google Drive Demo Video Link — Pending Recording Upload]` *(see [`docs/demo-script.md`](docs/demo-script.md) for the complete 4–5 minute recording script and checklist)*
- **License:** [MIT](LICENSE) *(confirm preferred open-source license before public submission)*

---

## Screenshots

| Landing & Dual Journeys | Target Lab (Hero Innovation) |
|---|---|
| ![PATHFINDER Landing](docs/screenshots/landing.png) | ![PATHFINDER Target Lab](docs/screenshots/target-lab.png) |

| Discover (Sunrise Exploratory Path) | Adaptive Roadmap |
|---|---|
| ![PATHFINDER Discover](docs/screenshots/discover.png) | ![PATHFINDER Roadmap](docs/screenshots/roadmap.png) |

| Dashboard & Evidence Coverage | |
|---|---|
| ![PATHFINDER Dashboard](docs/screenshots/dashboard.png) | *4 real progress tiles, Evidence Coverage Index, Skill Evidence Ledger, and contextual AI Coach* |

---

## The Problem

People rarely fail because they lack ambition — they struggle because they cannot see the **concrete gap** between wanting a career and knowing the **verifiable skills, projects, evidence, and sequence of steps** required to earn it. Existing platforms hand everyone generic personality quizzes, inflated "readiness %" scores, and recycled roadmaps.

**PATHFINDER** replaces guesswork with an **evidence model**:
- Every skill tracks its real status: `not_assessed`, `self_reported`, `inferred` (from hobbies), `assessed`, `demonstrated`, or `project_supported`.
- Every AI-adjacent card carries an explicit **Provenance Badge**: `Verified source`, `Public job description`, `Industry-level expectation`, `Curated PATHFINDER data`, `AI-generated suggestion`, or `Rule-based (no AI)`.
- **Zero fabricated metrics, companies, research DOIs, or job openings.**

---

## Two Distinct Journeys

| Journey | Audience | Visual Identity | Core Workflow |
|---|---|---|---|
| **DISCOVER** | Class 12, early UG, career switchers unsure what fits | **Sunrise** (warm terracotta coral & amber) | Progressive reflection on subjects, hobbies, natural activities, constraints & struggles → career families + grounded roles with supporting inputs, uncertainties, trade-offs, 1–2h "try it" experiments, side-by-side comparison, and editable **inferred skills** |
| **ADVANCE** | Learners & grads targeting a specific role or company | **Deep Indigo-to-Teal** | Target Lab (JD/role/URL intake) → Requirement-vs-Evidence Matrix → Adaptive Skill Assessment → Free-first Dependency Roadmap (re-plannable with diff) → Research-Backed Projects → Portfolio (`project_supported` upgrades) → Practice Interview Prep → Opportunities & AI Coach |

### Multi-Domain Coverage (Honest Depth)
- **Deep Curated Technology Coverage (18 roles):** Software Engineering (Full-Stack, Backend, Frontend, Mobile, QA Automation), Data & AI (Data Analyst, Data Engineer, Analytics Engineer, ML/Applied AI), Cybersecurity & GRC (SOC Analyst, GRC Specialist, AppSec Engineer), Cloud/DevOps/SRE, Embedded Systems & IoT Firmware, Technical PM & UX Design.
- **Honest Lighter Coverage (6 roles):** Commerce & Finance, Operations & Supply Chain, Digital Marketing/Growth, Computational/Life Sciences Research, Clinical Data/Health Informatics, and Biomedical Device QA — visibly tagged as lighter curated tracks rather than faking depth.

---

## Central Innovation: Target Lab

1. **Flexible Intake:** Enter a target role (+ optional company), paste a job description, or fetch a public posting URL via an **SSRF-hardened** server fetcher (`http/https` only, credential rejection, private/loopback/metadata IP & redirect-hop blocking, 5s timeout, 512 KB cap; prompts to paste text if blocked or JS-rendered).
2. **Untrusted-Data Extraction:** JD text is wrapped in `<untrusted_job_description>` delimiters and parsed into validated JSON (`responsibilities`, `requirements` with `essential` vs `desirable` reasoning and JD sentence quotes, `toolsAndTech`, `qualifications`).
3. **Requirement-vs-Evidence Matrix:** Deterministic comparison classifying each requirement as **Strong**, **Partial / Unverified**, **Skill Gap**, or **Unassessed**, accompanied by a documented **Evidence Coverage Index** formula (no opaque hiring scores).
4. **Role-Targeted Project Recommendations:** Generates projects mapped to actual requirement gaps with separate provenance tags for role relevance vs company context (never claiming company endorsement), plus beginner/intermediate/advanced variants and time feasibility.
5. **Direct Execution:** Feeds directly into the dependency-ordered **Roadmap**, **Research Briefs**, **Portfolio**, and **Practice Interview Prep**.

---

## Architecture Overview

```mermaid
flowchart LR
  UI["React 19 + TypeScript + Tailwind (Dusk Paper UI)"] -->|/api/* same-origin| API["Serverless API Router (server/app.ts)"]
  API -->|Auth & Tenant Isolation| DB["Supabase Postgres + RLS / Local SQLite Fallback"]
  API -->|Strict JSON Schema + Quota Gate| GROQ["Groq LPU API (gpt-oss-120b / gpt-oss-20b)"]
  API -->|AI_ENABLED=false or 429/Timeout| FALLBACK["Deterministic Rule-Based Engines"]
  API -->|SSRF-Hardened Fetch| URL["External Job Posting / Public Feeds"]
```

---

## Technologies, AI Models & Third-Party Services Used

| Category | Technology / Service | Purpose |
|---|---|---|
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, React Router v7, Lucide Icons, Framer Motion | Responsive Dusk Paper UI (`360px`–`1280px`) respecting `prefers-reduced-motion` |
| **Backend & Validation** | TypeScript Node 24 handlers (`server/`), Vercel Serverless adapter (`api/[...path].ts`), Zod, Cheerio | Request/AI schema validation, SSRF-safe HTML parsing, deterministic domain engines |
| **AI Provider & Models** | **Groq API** (`AI_PROVIDER=groq`): `openai/gpt-oss-120b` (primary synthesis, chat, project adaptation), `openai/gpt-oss-20b` (fast JD extraction, polish, interview critique), configurable fallback (`GROQ_MODEL_FALLBACK=qwen/qwen3.8-27b`) | Fast structured JSON (`json_schema`) inference with strict Zod validation + 1 retry |
| **Database & Auth** | **Supabase Free Tier** (PostgreSQL + Auth + Row-Level Security) + built-in Node 24 `node:sqlite` local adapter | Production multi-tenant RLS (`auth.uid() = user_id`) & zero-secret local evaluation/CI |
| **Hosting** | **Vercel Hobby** (free personal/non-commercial tier) | Static SPA + same-origin Node serverless `/api/*` functions |
| **Bot Protection (Optional)** | **Cloudflare Turnstile** (free tier, optional via env) | Accessible WCAG 2.2 AAA bot protection on signup |
| **Opportunity Feeds** | **Remotive Public API** (24h delay, max 4/day), **Arbeitnow Public API** (6h server cache) + Curated Official Portals | ToS-compliant attribution links + honest regional/domain search strategies |
| **Fonts** | Google Fonts (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`) | Open-licensed typography with system fallbacks |
| **Testing & Security** | Vitest, Playwright, `@axe-core/playwright`, ESLint, TypeScript, `scripts/secret-scan.mjs` | Unit, E2E, failure-mode, accessibility, and secret scanning |

---

## AI Safety, Provenance & Fallback Design

- **Key Hygiene:** `GROQ_API_KEY` and `SUPABASE_SERVICE_ROLE_KEY` exist only server-side. Client bundles never touch secrets; `.env` is gitignored; `npm run secret-scan` verifies source and `dist/`.
- **Prompt-Injection Defense:** External JD text and URL extracts are stripped of control characters, isolated inside `<untrusted_*>` delimiters, and checked for prohibited endorsement/guarantee claims before acceptance.
- **Shared Quota Protection:** Per-minute burst limit (`6 req/min`), per-user daily cap (`30 req/day`, `45,000 tokens/day`), global daily cap (`700 req/day`), and deterministic SHA-256 response caching (`ai_cache`). Remaining daily budget is shown in the UI.
- **Graceful Non-AI Fallback (`AI_ENABLED=false`):** Every core workflow — auth, profile, Discover exploration, deterministic Target Lab JD parser & gap engine, adaptive assessments, dependency-ordered roadmap & re-planner, portfolio, practice interviews, and context-grounded chat — works end-to-end with `Rule-based (no AI)` provenance badges when Groq is off, rate-limited (`429`), or unreachable.

---

## Curated vs AI-Generated Statement

- **Curated PATHFINDER Data (`data/`):** 24 career role taxonomies (`data/roles.json`), 24 verified free learning resources (`data/resources.json`), 10 verified public standards/datasets (`data/research_sources.json`), 21 adaptive assessment items (`data/assessment_banks.json`), 14 project templates (`data/project_templates.json`), 5 official career portals (`data/opportunity_portals.json`), and clearly labelled Sample Personas (`data/sample_persona.json`).
- **Rule-Based Deterministic Outputs:** Evidence matching, Coverage Index calculation, adaptive difficulty transitions, hour-budgeted roadmap scheduling, re-plan diffs, and fallback JD/chat responses.
- **AI-Generated Suggestions (when enabled):** Natural-language extraction of pasted JDs, tailored project adaptations, roadmap task rationales, mock interview feedback, portfolio wording polish (from user facts only), and conversational career coaching.

---

## Setup & Running Locally

### 1. Prerequisites
- **Node.js 22+ or 24+** (`node:sqlite` requires Node 22.5+/24; tested on Node `v24.13.1`)

### 2. Install & Configure Environment
```bash
git clone <your-public-repo-url>
cd Pathfinder
npm install
cp .env.example .env
```
Edit `.env`:
- **Zero-config local evaluation (no external accounts needed):** Keep `SUPABASE_URL=` blank (`STORAGE_MODE=auto`). Data persists locally in `.local-data/pathfinder.sqlite`.
- **With live Groq AI:** Add your free key from [console.groq.com/keys](https://console.groq.com/keys) as `GROQ_API_KEY=...` (server-side only — never expose with `VITE_`).
- **Test non-AI fallback:** Set `AI_ENABLED=false`.

### 3. Database Setup & Seed (Supabase Production)
1. Create a free project on [supabase.com](https://supabase.com).
2. In Supabase **SQL Editor**, run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) to create all 29 tables and Row-Level Security policies.
3. Run [`supabase/seed.sql`](supabase/seed.sql) (or regenerate from JSON via `npm run seed:sql`) to populate curated roles and assessment banks.
4. Set `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` in `.env` (locally) or in **Vercel Project Settings → Environment Variables** (deployment).

### 4. Run Dev Servers
```bash
npm run dev
# Frontend: http://localhost:5173
# Backend API: http://localhost:3001
```

### 5. Run Verification Suite
```bash
npm run check       # ESLint + TypeScript check + Vitest unit tests + Secret scan
npm run build       # Production client bundle + server typecheck
npm run test:e2e    # Full Playwright E2E + Axe accessibility + 360px/768px/1280px responsive tests
npm run smoke:live  # Live Supabase Postgres/Auth/RLS + live Groq JSON-schema + AI-off fallback suite (requires .env)
```

---

## Deployment Setup

1. Push this repository to a **public GitHub repository** (hackathon requirement).
2. Import the repository into **Vercel** (Hobby plan, personal/non-commercial use).
3. Add environment variables in **Vercel → Settings → Environment Variables**:
   - `STORAGE_MODE=supabase`, `SUPABASE_URL` *(root origin only, no `/rest/v1/`)*, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`
   - `AI_PROVIDER=groq`, `GROQ_API_KEY`, `GROQ_MODEL=openai/gpt-oss-120b`, `GROQ_MODEL_FAST=openai/gpt-oss-20b`, `GROQ_MODEL_FALLBACK=qwen/qwen3.8-27b`, `AI_ENABLED=true`
   - `APP_ORIGIN=https://<your-app>.vercel.app`, `SESSION_SECRET=<random-32-char-hex>`
4. Deploy (`vercel.json` routes `/api/*` to `api/[...path].ts` and SPA routes to `dist/index.html`). Follow [`docs/deployment-checklist.md`](docs/deployment-checklist.md) for Supabase Auth URL config, GitHub Actions keep-alive secrets, and post-deploy checks.

---

## Free-Tier Limits, Keep-Alive & Known Limitations

- See [`docs/free-tier-notes.md`](docs/free-tier-notes.md) for verified limits, non-commercial clauses (Vercel Hobby is strictly non-commercial), and terms retrieved on **2026-11-29**.
- **Supabase 7-day inactivity pause:** Free Supabase projects pause after 7 days without DB reads/writes. Configure `SUPABASE_URL` & `SUPABASE_ANON_KEY` in GitHub Secrets to activate [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml) (pings every 4 days), or resume manually from the Supabase dashboard.
- **Known Limitations:**
  - **Dependency Advisory (`zod < 4.6.6`):** `npm audit` flags `GHSA-mrhx-c7xc-m3w5` on `zod` (`3.24.2`) for oversized collection memory exhaustion, alongside dev-only test runner advisories (`vitest`/`tinypool`). Mitigated on the server via a strict 256 KB HTTP body cap in `server/dev-server.ts` and explicit `.max()` array/string bounds on every Zod schema in `server/ai/schemas.ts`; upgrading to `zod@4.x` requires breaking schema-API migration and is tracked as a post-hackathon upgrade.
  - LinkedIn, Workday, and login-walled job boards block automated server URL fetching; Target Lab detects unreadable/blocked pages and instructs users to paste the JD text directly.
  - Non-tech role tracks (Commerce, Business, Science, Healthcare-Tech) intentionally carry lighter curated depth than the 18 Technology roles.
  - Sample Persona accounts (`aarav.demo@pathfinder.local`, `meera.demo@pathfinder.local`) use seeded demo persistence clearly disclosed in the UI.
  - **Deployment Status:** Live public Vercel + Supabase setup steps are documented in [`docs/deployment-checklist.md`](docs/deployment-checklist.md) and pending owner configuration.
