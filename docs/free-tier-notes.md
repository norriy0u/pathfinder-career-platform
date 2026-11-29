# Free-Tier Verification & Service Terms Notes

**Retrieval Date:** 2026-11-29  
**Budget:** ₹0 (no paid plan, no credit-card-required trials that auto-convert).  
**Important Policy:** No free tier is permanent or unlimited. All limits below reflect verified documentation as of the retrieval date and may change at provider discretion.

---

## 1. Groq API (`https://console.groq.com`)

- **Purpose:** Primary LLM inference for Target Lab JD extraction, personalized task rationale enrichment, research-to-project adaptation, mock interview critique, and context-aware career chat.
- **Verified Models & Limits (Free Plan, org-wide):**
  - `openai/gpt-oss-120b` (primary synthesis): 131,072 context window, ~500 tps; Free Plan baseline **30 RPM / 1,000 RPD / 8,000 TPM / 200,000 TPD** (check Console → Limits for live account-specific caps).
  - `openai/gpt-oss-20b` (fast extraction/classification/summaries): 131,072 context window, ~1,000 tps; Free Plan baseline **30 RPM / 1,000 RPD / 8,000 TPM / 200,000 TPD**.
  - `llama-3.3-70b-versatile` / `llama-3.1-8b-instant`: Availability and exact quotas depend on current Groq Console Limits (configured via `GROQ_MODEL_FALLBACK` env var, never hard-coded outside `server/config/ai.ts`).
- **Structured Outputs:** Supports `response_format: { type: "json_schema", json_schema: { ..., strict: true|false } }` on supported models (incl. `openai/gpt-oss-120b` and `openai/gpt-oss-20b`). Server enforces strict Zod validation regardless.
- **Key Restrictions & Risks:**
  - Strict 8,000 TPM ceiling means prompts must stay compact (~1,200–2,500 tokens) and `max_tokens` must be capped per feature.
  - Shared single developer key across all app users requires per-user daily limits, global daily caps, and SHA-256 response caching (`ai_cache`).
  - Cached input tokens do not count against TPM/TPD where supported, though our app also caches full structured responses in Postgres/SQLite.

---

## 2. Supabase Free Tier (`https://supabase.com/pricing`)

- **Purpose:** Managed PostgreSQL database, Row-Level Security (`auth.uid()`), and authentication (email/password + magic link).
- **Verified Free Plan Limits:**
  - Up to **2 active projects** per organization.
  - **500 MB** database size, **1 GB** file storage.
  - **50,000 Monthly Active Users (MAUs)** for Auth.
  - **5 GB** egress bandwidth / month; **500,000** Edge Function invocations / month.
- **Critical Policy — 7-Day Inactivity Pausing:**
  - Free-tier projects automatically pause after **7 days of low/zero database activity** (actual DB reads/writes, not just static frontend traffic).
  - Paused projects preserve data for up to **1 year** and can be manually resumed from the Supabase Dashboard (after 1 year paused, subject to permanent deletion).
- **Keep-Alive Strategy:**
  - Included `.github/workflows/supabase-keepalive.yml` (runs every 4 days via cron when secrets are configured) executing a lightweight read query (`SELECT id FROM roles LIMIT 1`) via REST/health endpoint, plus clear manual wake instructions in `README.md`.

---

## 3. Hosting — Vercel Hobby vs Cloudflare Pages & Workers

- **Primary Choice for Hackathon Deployment: Vercel Hobby**
  - **Verified Limits:** 100 GB Fast Data Transfer/month, 1,000,000 CDN/function invocations/month, **4 CPU-hours/month** (max 300s duration per serverless invocation), 100 MB max file, 1 concurrent build.
  - **Non-Commercial Restriction:** **Strictly personal, non-commercial use only.** Cannot be used for revenue, ads, or commercial businesses without upgrading to Pro ($20/user/mo). Acceptable for this open-source student/hackathon project; **do not monetize on Hobby**.
  - **Limit Breach Behaviour:** No overage billing; deployments pause until next billing cycle or upgrade.
  - **Why chosen here:** Native TypeScript Node.js serverless functions (`/api/*`), zero CORS config on same origin, 300s timeout margin (far safer than Cloudflare Free's 10ms CPU time limit when parsing HTML/Zod/crypto).
- **Commercial-Permitted Alternative Documented: Cloudflare Pages & Workers (Free Tier)**
  - **Verified Limits:** Commercial use **allowed**; unlimited static asset bandwidth; **100,000 dynamic Worker requests/day**; **10 ms CPU time per invocation**; 500 builds/month; 20,000 files/site (25 MiB/file).
  - **Caveat:** Exceeding 100k dynamic requests/day triggers temporary HTTP errors (Error 1027) until UTC reset. Kept documented as the Day-1 migration path if PATHFINDER transitions into a commercial product.

---

## 4. Bot / Abuse Protection — Cloudflare Turnstile (Optional Free Integration)

- **Verified Free Tier Limits:** Unlimited verification challenges/requests, up to **20 widgets/account** and **10 hostnames/widget**, 7-day analytics retention, Cloudflare branding shown, **WCAG 2.2 AAA accessible**, works without Cloudflare DNS.
- **Integration Design:** Supported via optional `TURNSTILE_SITE_KEY` + `TURNSTILE_SECRET_KEY` env vars on signup/expensive routes; gracefully bypassed with local validation + strict server rate limiting when keys are absent.

---

## 5. Opportunity Feeds — Public APIs & Terms Check

- **Remotive Public API (`https://remotive.com/api/remote-jobs`):**
  - Free, no API key required. **24-hour listing delay** relative to live site.
  - Fair-use limits: max **4 requests/day** recommended; >2 req/min risks IP block.
  - **Mandatory ToS:** Must credit Remotive and link directly to the Remotive listing URL; prohibited from republishing to mass job aggregators (LinkedIn, Google Jobs, Jooble) or gating listings behind email harvesting.
- **Arbeitnow Public API (`https://www.arbeitnow.com/api/job-board-api`):**
  - Free, no API key required for hobby/side-project use (EU/UK/remote ATS feeds).
  - **Mandatory ToS:** Must display a clear link back to `arbeitnow.com` source listing. Commercial scaling requires contacting Arbeitnow for a paid arrangement.
- **The Muse / Adzuna / USAJOBS Evaluated & Not Used as Default:**
  - *Adzuna:* Free key has a **14-day commercial trial limit** and requires registration.
  - *USAJOBS:* U.S. federal government roles only; narrow fit for students/India/tech breadth.
  - *The Muse:* Requires app key registration for reliable limits.
- **Implementation Decision:** Query Remotive + Arbeitnow **at most once every 6 hours** server-side with DB caching (`opportunities` table), enforce mandatory source attribution + retrieval date, NEVER label a role `"Open"` unless provided by source, and always surface an **honest curated search strategy & verified official career portal links** alongside them (covering India internships, GRC, Embedded, Commerce, Science, and Healthcare-Tech where remote EU/global feeds are sparse).

---

## 6. Fonts & Iconography

- **Google Fonts:** `Fraunces` (display headlines), `Plus Jakarta Sans` (UI & body), `JetBrains Mono` (code/tokens/metrics) — SIL Open Font License 1.1 (free for open-source and commercial use), with resilient system font fallbacks.
- **Icons:** `lucide-react` (ISC License, free & open source).
- **Illustrations:** 100% original inline SVGs authored specifically for PATHFINDER's "Dusk Paper" design system.
