<div align="center">

![PATHFINDER Banner](docs/banner.svg)

<br/>

[![Live App](https://img.shields.io/badge/Live_App-Vercel_Production-0F766E?style=for-the-badge&logo=vercel&logoColor=white)](https://pathfinder-career-platform-lemon.vercel.app)
[![Demo Video](https://img.shields.io/badge/Working_Demo-Google_Drive-D95D39?style=for-the-badge&logo=googledrive&logoColor=white)](https://drive.google.com/file/d/1i_gdbQ-3xkM1P4ju783qHwf2F-aT6jC-/view?usp=sharing)
[![GitHub Repo](https://img.shields.io/badge/Repo-Public-1D4E68?style=for-the-badge&logo=github&logoColor=white)](https://github.com/norriy0u/pathfinder-career-platform)
[![License](https://img.shields.io/badge/License-MIT-4E546C?style=for-the-badge)](LICENSE)

[![React 19](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](#-tech-stack-used)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-3178C6?style=flat-square&logo=typescript&logoColor=white)](#-tech-stack-used)
[![Tailwind v4](https://img.shields.io/badge/Tailwind_CSS-v4-0F172A?style=flat-square&logo=tailwindcss&logoColor=38BDF8)](#-tech-stack-used)
[![Supabase Postgres + RLS](https://img.shields.io/badge/Supabase-Postgres_%2B_RLS-1C1C1C?style=flat-square&logo=supabase&logoColor=3ECF8E)](#-tech-stack-used)
[![Groq AI](https://img.shields.io/badge/Groq_API-gpt--oss--120b_%2F_20b-F55036?style=flat-square)](#-ai-tools-used--their-contribution)
[![Playwright + Vitest](https://img.shields.io/badge/Verified-Unit_%2B_E2E_%2B_Live_Smoke-0F766E?style=flat-square)](#-how-to-run-the-project)

<p>
  <a href="#-demo--live-links">Demo &amp; Live Links</a> ·
  <a href="#-project-overview--problem-solved">Problem &amp; Overview</a> ·
  <a href="#-key-features">Key Features</a> ·
  <a href="#-visual-walkthrough">Screenshots</a> ·
  <a href="#-tech-stack-used">Tech Stack</a> ·
  <a href="#-ai-tools-used--their-contribution">AI Tools Used</a> ·
  <a href="#-how-to-run-the-project">How to Run</a>
</p>

</div>

---

## 🔗 Demo & Live Links

| Resource | Link | Notes |
|---|---|---|
| 🌐 **Live Deployed Platform** | **[https://pathfinder-career-platform-lemon.vercel.app](https://pathfinder-career-platform-lemon.vercel.app)** | Deployed on Vercel Hobby with live Supabase PostgreSQL + RLS and live Groq AI inference |
| 🎥 **Working Demo Recording (Google Drive)** | **[Watch 3m 06s End-to-End Live Walkthrough](https://drive.google.com/file/d/1i_gdbQ-3xkM1P4ju783qHwf2F-aT6jC-/view?usp=sharing)** | Silent screen recording (`1280×720`) captured directly on the live Vercel deployment covering Landing, Onboarding, Discover, Target Lab, Roadmap + Re-plan, Assessments, Portfolio, Interview Prep, AI Coach, and Dashboard |
| 📂 **Public GitHub Repository** | **[https://github.com/norriy0u/pathfinder-career-platform](https://github.com/norriy0u/pathfinder-career-platform)** | Full source code, curated datasets, Supabase SQL migrations, verification scripts, and tests |

> [!TIP]
> Judges can inspect both the **live production site** and **Try Sample Persona** modes (seeded demo data clearly labelled in the UI) or create a new account directly from the landing page.

---

## 🎯 Project Overview & Problem Solved

**PATHFINDER** (*"Career clarity, backed by evidence"*) is an evidence-first, multi-domain AI career development platform built for the UnsaidTalks Hackathon.

### The Problem
Students, recent graduates, and career changers rarely struggle from lack of ambition — they struggle because existing platforms give everyone generic personality quizzes, inflated readiness percentages, and recycled checklists without showing the **concrete gap** between wanting a career and earning the **verifiable skills, projects, and proof** it requires.

### How PATHFINDER Solves It
Instead of opaque scores or fabricated advice, PATHFINDER models career preparation around **verifiable evidence**:
- **6-Stage Skill Evidence Ledger:** Every skill tracks its real backing — `not_assessed`, `self_reported`, `inferred` (derived from hobbies and editable), `assessed`, `demonstrated`, or `project_supported`.
- **Mandatory Provenance Badges:** Every card labels its exact origin (`Verified source`, `Public job description`, `Industry-level expectation`, `Curated PATHFINDER data`, `AI-generated suggestion`, or `Rule-based (no AI)`).
- **Zero Fabrication Policy:** Never invents company tech stacks, hiring odds, unverified job openings, or fake research DOIs.

### Honest Multi-Domain Coverage
- **Deep Technology Tracks (18 roles):** Full-Stack, Backend, Frontend, Mobile, QA Automation, Data Analyst, Data Engineer, Analytics Engineer, ML / Applied AI, Cybersecurity SOC, GRC Specialist, AppSec Engineer, Cloud / DevOps / SRE, Embedded & IoT Firmware, Technical Product Management, and UX Design.
- **Honestly Labelled Lighter Non-Tech Tracks (6 roles):** Commerce & Finance, Operations & Supply Chain, Digital Marketing / Growth, Computational / Life Sciences Research, Clinical Data / Health Informatics, and Biomedical Device QA — explicitly tagged as lighter curated tracks rather than faking depth.

---

## ✨ Key Features

### 1. Dual Journeys (Visibly Distinct in Tone, Color & Workflow)
| Journey | Built For | Visual Theme | Core Flow |
|---|---|---|---|
| **DISCOVER** | Class 12 students, early undergraduates, and undecided switchers | **Sunrise** (warm terracotta coral & amber) | Progressive reflection on subjects, hobbies, natural activities, struggles, and constraints → grounded career families + specific roles showing **which user inputs support each role**, **what remains uncertain**, **trade-offs**, **1–2h try-it experiments**, **side-by-side comparison**, and **editable unverified inferred skills** |
| **ADVANCE** | Focused learners & job seekers targeting concrete roles | **Deep Indigo-to-Teal** | **Target Lab** JD/role/URL intake → **Requirement-vs-Evidence Matrix** → **Adaptive Skill Check** → **Hour-Budgeted Dependency Roadmap** (with Re-plan Diff) → **Research-Backed Projects** → **Portfolio** (`project_supported` upgrades) → **Interview Prep** → **Opportunities** & **AI Coach** |

### 2. Central Innovation: **Target Lab**
1. **Flexible Intake:** Analyze a role (+ optional company), paste a real job description, or fetch a public posting URL through an **SSRF-hardened fetcher** (`http/https` only, credential stripping, private/loopback/metadata IP & redirect-hop blocking, 5s timeout, 512 KB cap; prompts to paste text if a site blocks bots or requires login).
2. **Untrusted-Data Boundary:** Job descriptions are sanitized and wrapped inside `<untrusted_job_description>` delimiters before AI extraction of responsibilities, quoted requirements, `essential` vs `desirable` rationale, tools, and qualifications.
3. **Requirement-vs-Evidence Matrix & Coverage Index:** Deterministically classifies every requirement against the user's real evidence ledger (**Strong**, **Partial / Unverified**, **Skill Gap**, or **Unassessed**) with a transparent **Evidence Coverage Index** formula popover.
4. **Role-Targeted Project Recommendations:** Generates gap-targeted projects with beginner/intermediate/advanced variants, weekly hour feasibility, and separate provenance badges for role relevance vs company context (never claiming company endorsement).

### 3. Complete Career Execution Loop
- **Resumable 4-Step Onboarding:** Auto-saves each step with *"Why we ask"* explanations and full export/delete controls.
- **Adaptive Skill Assessment:** Deterministic step-up/step-down checkpoints (`2 consecutive correct` steps UP, misses step DOWN) paired with confidence calibration and honest competence scope disclaimers.
- **Free-First Dependency Roadmap + Re-plan Diff:** Respects weekly hour budgets, skips skills you already demonstrated, links to verified `₹0` primary documentation, and preserves completed tasks when re-planning (`10h → 5h` shows an exact diff summary).
- **Portfolio Proof & Skill Upgrades:** Submitting concrete project implementations, individual contributions, and observed results upgrades demonstrated skills to **`project_supported`**.
- **Practice Interview Prep & Verified Opportunities:** Targeted technical, scenario, and behavioral practice prompts plus **Remotive** & **Arbeitnow** public API feeds cached every 6 hours with mandatory source links, gracefully backed by curated official portals (`NCS India`, `AICTE`, `Greenhouse`, `Lever`, `GSoC`).
- **Context-Grounded AI Coach:** Reads compact saved profile, Target Lab gaps, and active Week tasks, cites exact `Context used` pills, persists threads in PostgreSQL, and admits when background data is missing.

---

## 📸 Visual Walkthrough

| Landing Page & Dual Journeys | Target Lab — Requirement Matrix & Projects |
|---|---|
| ![PATHFINDER Landing](docs/screenshots/landing.png) | ![PATHFINDER Target Lab](docs/screenshots/target-lab.png) |

| Discover (Sunrise Exploratory Path) | Adaptive Roadmap & Re-Plan Diff |
|---|---|
| ![PATHFINDER Discover](docs/screenshots/discover.png) | ![PATHFINDER Roadmap](docs/screenshots/roadmap.png) |

| Dashboard & Evidence Coverage Index | Quick Summary |
|---|---|
| ![PATHFINDER Dashboard](docs/screenshots/dashboard.png) | • 4 real progress tiles backed by PostgreSQL / SQLite<br>• Evidence Coverage Index bar + formula breakdown<br>• Skill Evidence Ledger (`not_assessed` → `project_supported`)<br>• Contextual AI Coach drawer accessible from any route |

---

## 🛠️ Tech Stack Used

| Layer | Technologies & Services | Role in PATHFINDER |
|---|---|---|
| **Frontend UI** | React 19, TypeScript 5.7, Vite 6, Tailwind CSS v4, React Router v7, Lucide React, Framer Motion | Responsive Dusk Paper editorial UI (`360px`–`1280px`) with `prefers-reduced-motion` support and accessible contrast |
| **Backend & Serverless API** | Node 24 TypeScript handlers (`server/`), Vercel Serverless adapter (`api/[...path].ts`), Zod, Cheerio | Same-origin `/api/*` routing, SSRF-guarded HTML text extraction, strict schema validation, deterministic domain engines |
| **Database & Authentication** | **Supabase Free Tier** (PostgreSQL + Auth + Row-Level Security across 29 tables) + built-in Node 24 `node:sqlite` local fallback | Strict Postgres multi-tenant isolation (`auth.uid() = user_id`), zero-config local SQLite mode (`STORAGE_MODE=auto`), Demo Sample Persona support |
| **AI Inference** | **Groq LPU API** (`AI_PROVIDER=groq`) | Fast structured JSON (`json_schema` + `json_object` fallback) inference with Zod runtime validation |
| **Deployment & Automation** | **Vercel Hobby** + GitHub Actions (`.github/workflows/supabase-keepalive.yml`) | Static SPA + serverless `/api/*` hosting with `APP_ORIGIN`-bound CORS headers + 4-day Supabase keep-alive ping |
| **External Job Feeds** | Remotive Public API, Arbeitnow Public API, Official Portals | 6-hour server-cached opportunity feeds with mandatory source attribution and soft fallback |
| **Security & Bot Protection** | Optional Cloudflare Turnstile, `scripts/secret-scan.mjs` | Server-only API keys, prompt-injection delimiters, rate limits, history secret scanning |
| **Quality & Testing** | Vitest (`14` unit tests), Playwright + `@axe-core/playwright` (`2` full E2E + responsive/a11y suites), ESLint | Automated correctness, SSRF/RLS verification, responsive layout & accessibility gates |
| **Fonts** | Google Fonts (`Fraunces`, `Plus Jakarta Sans`, `JetBrains Mono`) | Open-licensed editorial display, UI, and monospace typography |

```mermaid
flowchart LR
  UI["React 19 + TypeScript (Dusk Paper UI)"] -->|/api/* same-origin| API["Serverless API Router (server/app.ts)"]
  API -->|Auth & RLS Tenant Isolation| DB["Supabase Postgres + RLS / Local SQLite"]
  API -->|Strict JSON Schema + Quota Gate| GROQ["Groq LPU API (gpt-oss-120b / 20b / qwen)"]
  API -->|AI_ENABLED=false or 429/Timeout| FALLBACK["Deterministic Rule-Based Engines"]
  API -->|SSRF-Hardened Fetch| URL["Public Job Postings & Opportunity Feeds"]
```

---

## 🤖 AI Tools Used & Their Contribution

Every AI integration is strictly **server-side**, validated against Zod schemas (`server/ai/schemas.ts`), rate-limited, cached by SHA-256 hash (`ai_cache`), and paired with a **100% deterministic fallback** (`Rule-based (no AI)`).

| AI Service / Model | Exact Contribution in PATHFINDER | Guardrails & Provenance |
|---|---|---|
| **`openai/gpt-oss-20b` (Groq Fast Model)** | • **Target Lab JD Extraction** (`jdExtract`): parses untrusted job posting text into structured responsibilities, quoted requirements, essential/desirable tags, tools, and qualifications.<br>• **Role-Targeted Project Recommendations** (`projectBrief`): tailors project briefs and beginner/intermediate/advanced variants to actual gaps.<br>• **Roadmap Task Rationales** (`roadmapEnrich`), **Interview Critique** (`interviewFeedback`), & **Portfolio Wording Polish** (`portfolioPolish`). | Runs with `max_completion_tokens` + `reasoning_effort: "low"` and strict Zod validation. Never alters deterministic schedules or invents user facts. Tagged `AI-generated suggestion`. |
| **`openai/gpt-oss-120b` (Groq Primary Synthesis)** | • **Discover Career Rationales** (`discover`): generates supporting user-input mappings, honest uncertainties, and hobby-inferred skill candidates.<br>• **Context-Grounded AI Career Coach** (`chat` & `chatSummary`): answers questions strictly from saved profile stage, Target Lab gaps, and active Week tasks. | Reads compact saved context only; emits explicit `Context used` chips and states when profile information is missing. |
| **`qwen/qwen3.8-27b` (`GROQ_MODEL_FALLBACK`)** | Automatic model fallback when primary/fast models return transient errors or `400 json_validate_failed`. | Retried automatically before switching to deterministic fallback. |
| **Deterministic Rule-Based Engine (`AI_ENABLED=false` or `429` / Timeout)** | Evidence matching, Coverage Index math, adaptive difficulty transitions, hour-budgeted roadmap scheduling, Re-plan diffs, fallback JD parser, and fallback coaching. | Ensures zero workflow breaks if AI is disabled or rate-limited (`6 req/min`, `30 req/day/user`, `700 req/day` global). Tagged `Rule-based (no AI)`. |
| **Development Assistant** | **Google Antigravity** coding agent assisted with full-stack scaffolding, Supabase RLS verification, live Playwright smoke/walkthrough scripting, and security checks. | All behavior verified by unit tests, Playwright E2E, live Supabase+Groq smoke tests, and secret scanning. |

### Curated vs AI-Generated Boundaries
- **Curated Local Data (`data/`):** 24 role taxonomies (`data/roles.json`), 24 verified `₹0` learning resources (`data/resources.json`), 10 verified public standards/datasets (`data/research_sources.json`), 21 adaptive assessment items (`data/assessment_banks.json`), 14 project templates (`data/project_templates.json`), 5 official career portals (`data/opportunity_portals.json`), and clearly labelled Sample Personas (`data/sample_persona.json`).

---

## 💻 How to Run the Project

### 1. Prerequisites
- **Node.js 22.5+ or 24+** (`node:sqlite` requires Node 22.5+/24; built and verified on Node `v24.13.1`).

### 2. Clone & Install
```bash
git clone https://github.com/norriy0u/pathfinder-career-platform.git
cd pathfinder-career-platform
npm install
cp .env.example .env
```

### 3. Choose Storage & AI Mode in `.env`
- **Option A — Zero-Config Local Run (no external keys needed):**
  - Leave `SUPABASE_URL=` blank (`STORAGE_MODE=auto`) → automatically persists to local SQLite (`.local-data/pathfinder.sqlite`).
  - Leave `GROQ_API_KEY=` blank or set `AI_ENABLED=false` to run full deterministic **Rule-based (no AI)** mode.
- **Option B — Full Cloud + Live AI Mode (matches production):**
  1. Create a free Supabase project, open **SQL Editor**, and run [`supabase/migrations/001_initial_schema.sql`](supabase/migrations/001_initial_schema.sql) (29 tables + RLS) followed by [`supabase/seed.sql`](supabase/seed.sql).
  2. Copy a free Groq API key from [console.groq.com/keys](https://console.groq.com/keys).
  3. Set `STORAGE_MODE=supabase`, `SUPABASE_URL` *(root origin URL only, e.g. `https://<project-ref>.supabase.co`)*, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `AI_ENABLED=true`, and `SESSION_SECRET`.

### 4. Start Development Servers
```bash
npm run dev
# Frontend UI: http://localhost:5173
# Backend API: http://localhost:3001
```

### 5. Run All Verification & Security Suites
```bash
npm run check       # ESLint + TypeScript (client & server) + 14 Vitest unit tests + Secret scan
npm run build       # Production client bundle (dist/) + server typecheck
npm run test:e2e    # Playwright end-to-end journey + Axe accessibility + 360px/768px/1280px responsive check
npm run smoke:live  # Live Supabase Auth/Postgres/RLS + live Groq JSON-schema + AI-off fallback check (needs .env)
```

---

## ☁️ Deployment, Free-Tier Guardrails & Known Limitations

- **Production Hosting:** Live on **Vercel Hobby** at **[https://pathfinder-career-platform-lemon.vercel.app](https://pathfinder-career-platform-lemon.vercel.app)** (`vercel.json` rewrites `/api/*` → [`api/[...path].ts`](api/%5B...path%5D.ts) with `includeFiles: "data/**"` and strict `APP_ORIGIN` CORS headers in [`server/security/headers.ts`](server/security/headers.ts); see [`docs/deployment-checklist.md`](docs/deployment-checklist.md)).
- **Supabase Keep-Alive:** Free Supabase projects pause after 7 days without DB activity; [`.github/workflows/supabase-keepalive.yml`](.github/workflows/supabase-keepalive.yml) pings the `roles` catalog every 4 days using GitHub Secrets (verified green).
- **Free-Tier Policy & Terms:** See [`docs/free-tier-notes.md`](docs/free-tier-notes.md) for Vercel Hobby non-commercial terms, Groq RPM/TPD budgets, and Remotive/Arbeitnow attribution rules.
- **Known Limitations:**
  - **Dependency Advisory (`zod@3.24.2`):** Flagged by `npm audit` (`GHSA-mrhx-c7xc-m3w5` collection memory exhaustion on `zod < 4.6.6`), mitigated server-side via strict HTTP body limits and explicit `.max()` array/string bounds on every schema in [`server/ai/schemas.ts`](server/ai/schemas.ts); upgrading to `zod@4.x` is tracked post-hackathon due to breaking API changes.
  - LinkedIn, Workday, and login-walled ATS boards block automated server HTML fetching; Target Lab catches blocked responses cleanly and instructs users to paste the JD text directly.
  - Non-tech tracks intentionally carry lighter curated depth than the 18 technology roles.
