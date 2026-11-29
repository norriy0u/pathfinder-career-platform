# PATHFINDER — 4–5 Minute Screen-Recording Script & Pre-Recording Checklist

> **Reminder (Hackathon Rules):** The PDF requires a **Google Drive link** to the working demo screen recording embedded/linked in `README.md` (even if recorded with Loom/OBS first, download/upload or share via Google Drive).

---

## Pre-Recording Checklist

- [ ] **Environment verified:** Confirm `AI_ENABLED=true` and `GROQ_API_KEY` are set in server/host env (or verify both live AI mode and fallback toggle).
- [ ] **Fresh or seeded Sample Persona ready:** Have the public URL (or `http://localhost:5173`) open in an incognito/clean browser window with extensions hidden.
- [ ] **Sample JD copied to clipboard:** Keep a realistic job description ready (e.g., FinSafe Cloud Junior Security & GRC Analyst or a real public JD from Greenhouse/Lever).
- [ ] **Accessibility / Motion check:** Ensure OS/browser `prefers-reduced-motion` is OFF if showcasing gentle transitions, or ON if verifying reduced-motion compliance. Zoom at 100% (`1280×800` or `1440×900`).
- [ ] **Audio & mic check:** Test mic levels for 10 seconds before full take; close desktop notifications.
- [ ] **Security check:** Never show `.env`, Groq Console API keys, or Supabase secret keys on screen!

---

## Recording Script (~4 min 30 sec)

### 0:00 – 0:35 · The Problem & Two-Journey Landing
- **On screen:** Open the PATHFINDER landing page (`/`).
- **Say:** *"Most career platforms hand everyone the same generic quiz and recycled checklist. Students can't see the real evidence gap between wanting a career and earning it. PATHFINDER — 'Career clarity, backed by evidence' — splits into two honest journeys from the first screen: **Discover** in warm Sunrise for uncertain learners, and **Advance** in focused Indigo-Teal for people targeting specific roles."*

### 0:35 – 1:15 · Discover vs Advance & Progressive Onboarding
- **On screen:** Click **Explore Undecided Demo** (or walk through Onboarding Stepper) → show **Discover** career families, supporting inputs, uncertainties, low-cost try-it experiments, side-by-side comparison, and **Possible / Inferred Skills** (explicitly labelled unverified).
- **Say:** *"For uncertain Class 12 or early UG students, Discover never spits out a personality verdict. It shows which user inputs support each role, what remains uncertain, 1-hour experiments to test fit, and treats hobby-derived skills strictly as editable 'inferred' candidates — never verified proof."*
- **Action:** Switch to **Sample Persona (Target Lab)** or open **Onboarding** briefly to show the 4-step resumable stepper with *"Why we ask"* banners.

### 1:15 – 1:55 · Skill Assessment with Evidence Calibration
- **On screen:** Open **Assessments**, select a role, run an **Adaptive Skill Check** showing Beginner → Intermediate step-up and confidence slider, submit and show `Assessed` result with the honest competence disclaimer.
- **Say:** *"Short quizzes verify conceptual checkpoints — they never pretend to certify full competence. Each answer steps difficulty deterministically and updates your profile evidence."*

### 1:55 – 2:55 · HERO: Target Lab on a Real Pasted Job Description
- **On screen:** Click **Target Lab** in the left sidebar (`HERO` badge). Click **Load Sample JD** (or paste a real JD under **Paste Job Description**), optionally note the **Fetch Posting URL (SSRF-safe)** tab, then click **Analyze Target & Compare Evidence**.
- **Say:** *"Here is PATHFINDER's central innovation: Target Lab. It treats job descriptions as untrusted data inside delimited boundaries, extracts structured responsibilities and requirements with exact JD source quotes, distinguishes essential vs desirable expectations, and compares every line against your real evidence — Strong Match, Partial / Unverified, Skill Gap, or Unassessed — with provenance badges on every output."*
- **Action:** Scroll through the **Requirement-vs-Evidence Matrix** and **Role-Targeted Project Recommendations**, pointing out separate provenance badges (role relevance vs company relevance, explicitly noting no company endorsement) and beginner/intermediate/advanced variants.

### 2:55 – 3:35 · Personalised Roadmap, Re-plan & Portfolio Upgrade
- **On screen:** Click **Build Roadmap from Gaps** → show skipped already-evidenced skills, free primary doc links, and *"Why this task"* explanations. Click the circle checkbox on a Week 1 task to mark it done, change **Weekly Hours Budget** from `10` to `5`, click **Re-plan Schedule**, and highlight the green **Re-plan Diff** banner. Briefly click **Portfolio** to show how saving a factual build upgrades skills to `project_supported`.
- **Say:** *"Your roadmap fits strictly inside your weekly hour budget and skips skills you've already proven. When semester exams cut your hours in half, re-planning preserves completed work and explains the exact diff."*

### 3:35 – 4:10 · Context-Aware AI Coach & Real Dashboard
- **On screen:** Click **AI Coach** in the sidebar, click the **"What should I work on this week?"** chip → highlight it reading your exact active roadmap and Week tasks. Switch to **Dashboard** showing the 4 real stat tiles, Evidence Coverage Index bar, and Skill Evidence Ledger.
- **Say:** *"The AI coach reads only compact saved context — your target role, evidence gaps, and current-week roadmap tasks — and says 'I don't have that information yet' when data is missing."*

### 4:10 – 4:35 · Graceful Fallback (AI Off / Quota Protection)
- **On screen:** Point to **Profile & Settings** (AI Quota & System Transparency card, **Export All Data (JSON)**, **Delete Account**) and demonstrate/show `AI_ENABLED=false` running **Rule-based Fallback Mode (AI off)** with `Rule-based (no AI)` provenance badges cleanly preserving all data.
- **Say:** *"All AI outputs pass strict schema validation and per-user quota limits. If Groq hits a rate limit or `AI_ENABLED=false`, PATHFINDER switches cleanly to deterministic rule-based engines labelled `Rule-based (no AI)`. Thank you!"*
