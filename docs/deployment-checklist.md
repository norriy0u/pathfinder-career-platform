# PATHFINDER Deployment Checklist (Pending Manual Action)

> **Status:** Code, schema, serverless adapter, security headers, and `.env.example` are ready. Every external deployment step below is **pending your manual action** — nothing has been pushed to GitHub or deployed to Vercel yet.

---

## Pre-Flight Confirmation (Already Verified in Code)
- `vercel.json` routes `/api/*` → `/api/[...path]` and SPA routes → `/index.html`, with `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, and `Permissions-Policy`.
- `server/security/headers.ts` binds production CORS (`Access-Control-Allow-Origin`) strictly to `APP_ORIGIN`.
- `api/[...path].ts` delegates all serverless API requests to `server/app.ts` (zero secrets exposed to browser).
- `.env.example` documents every required variable including `STORAGE_MODE=supabase`, `APP_ORIGIN`, `SESSION_SECRET`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `GROQ_API_KEY`, `GROQ_MODEL`, `GROQ_MODEL_FAST`, `GROQ_MODEL_FALLBACK`, and `AI_ENABLED`.

---

## (a) Create Public GitHub Repository & Push `[PENDING]`
1. Sign in to GitHub and create a **public** repository (e.g., `pathfinder-career-platform`). *(Reminder: private repos are disqualified by hackathon rules.)*
2. Verify `.env` is ignored (`git status` must NOT list `.env`) and run:
   ```bash
   node scripts/secret-scan.mjs --history
   git remote add origin https://github.com/<your-username>/<your-repo>.git
   git push -u origin main
   ```

## (b) Import Into Vercel Hobby `[PENDING]`
1. Sign in at [vercel.com/new](https://vercel.com/new) (Hobby tier — strictly personal/non-commercial).
2. Click **Add New → Project** and import your public GitHub repository.
3. Keep the detected Vite framework settings (`Build Command: npm run build`, `Output Directory: dist`).

## (c) Set Environment Variables in Vercel Dashboard `[PENDING]`
Open **Vercel Project → Settings → Environment Variables** (select **Production** and **Preview**) and add every variable from `.env.example`:
- **Storage & Supabase:**
  - `STORAGE_MODE=supabase`
  - `SUPABASE_URL=<your-supabase-project-url>` *(origin only, e.g. `https://<project-ref>.supabase.co` — no `/rest/v1/`)*
  - `SUPABASE_ANON_KEY=<your-supabase-anon-key>`
  - `SUPABASE_SERVICE_ROLE_KEY=<your-supabase-service-role-key>` *(server-only; never expose with `VITE_`)*
- **Groq AI:**
  - `AI_PROVIDER=groq`
  - `GROQ_API_KEY=<your-groq-api-key>` *(server-only)*
  - `GROQ_MODEL=openai/gpt-oss-120b`
  - `GROQ_MODEL_FAST=openai/gpt-oss-20b`
  - `GROQ_MODEL_FALLBACK=qwen/qwen3.8-27b`
  - `AI_ENABLED=true`
  - `AI_TIMEOUT_MS=15000`
- **Quota & Feeds:**
  - `AI_DAILY_USER_LIMIT=30`
  - `AI_DAILY_GLOBAL_LIMIT=700`
  - `AI_RPM_USER_LIMIT=6`
  - `AI_DAILY_USER_TOKEN_LIMIT=45000`
  - `ENABLE_LIVE_OPPORTUNITIES=true`
- **Security & Origin:**
  - `APP_ORIGIN=https://<your-vercel-domain>.vercel.app`
  - `SESSION_SECRET=<generate a random 32+ character hex string>`

Trigger **Redeploy** after saving environment variables.

## (d) Configure Supabase Auth Site URL & Redirect URLs `[PENDING]`
1. Ensure you have run `supabase/migrations/001_initial_schema.sql` and `supabase/seed.sql` in **Supabase → SQL Editor**.
2. Open **Supabase Dashboard → Authentication → URL Configuration**.
3. Set **Site URL** to `https://<your-vercel-domain>.vercel.app`.
4. Under **Redirect URLs**, add:
   - `https://<your-vercel-domain>.vercel.app/**`
   - `http://localhost:5173/**` *(for local development)*

## (e) Add GitHub Actions Secrets for Supabase Keep-Alive `[PENDING]`
1. Open your GitHub repository → **Settings → Secrets and variables → Actions**.
2. Add two **Repository secrets**:
   - `SUPABASE_URL`
   - `SUPABASE_ANON_KEY`
3. Open **Actions → Supabase Free-Tier Keep-Alive → Run workflow** once to confirm the 4-day scheduled ping passes (`HTTP 200`).

## (f) Post-Deploy End-to-End Verification `[PENDING]`
Once deployed on `https://<your-vercel-domain>.vercel.app`:
1. **`/api/health` check:** Open `https://<your-vercel-domain>.vercel.app/api/health` and confirm `"status":"ok"`, `"storageMode":"supabase"`, `"dbReachable":true`, `"aiEnabled":true`.
2. **Signup & Persistence:** Create a real account, finish Onboarding step 1–4, reload the page (`F5`), and verify profile & skills remain saved.
3. **Target Lab (Live Groq + Cache):** Open **Target Lab**, click **Load Sample JD**, run analysis, verify `AI-generated suggestion` provenance badge + Requirement Matrix + Projects; re-run the exact same JD and confirm fast cached behavior.
4. **Fallback Check (`AI_ENABLED=false`):** Temporarily set `AI_ENABLED=false` in Vercel Environment Variables, redeploy, verify Target Lab and Chat display `Rule-based (no AI)` cleanly without errors, then restore `AI_ENABLED=true`.
5. **Final Links:** Record your 4–5 minute demo video (`docs/demo-script.md`), upload to **Google Drive** (*Anyone with link*), add the live URL and Drive link to `README.md`, push, and submit on Unstop.
