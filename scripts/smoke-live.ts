/**
 * Live Smoke Test Script for PATHFINDER (Supabase + Groq).
 * Never prints secrets or tokens. Reads .env locally and verifies:
 *  1. Health endpoint in STORAGE_MODE=supabase + AI_ENABLED=true
 *  2. Signup / Login for User A & User B
 *  3. Onboarding persistence
 *  4. Target Lab with sample JD (live Groq + Zod validation + repeat cache hit)
 *  5. Roadmap generation
 *  6. Chat reading saved roadmap
 *  7. Quota counters persisting in DB across separate SupabaseRepository instances
 *  8. Strict RLS isolation between User A and User B
 *  9. Graceful AI_ENABLED=false fallback
 */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';

const envPath = path.resolve(process.cwd(), '.env');
if (!fs.existsSync(envPath)) {
  console.error('❌ .env not found at', envPath, '— cannot run live Supabase + Groq smoke tests.');
  process.exit(2);
}

for (const rawLine of fs.readFileSync(envPath, 'utf8').split(/\r?\n/)) {
  const line = rawLine.trim();
  if (!line || line.startsWith('#')) continue;
  const idx = line.indexOf('=');
  if (idx > 0) {
    const k = line.slice(0, idx).trim();
    let v = line.slice(idx + 1).trim();
    if ((v.startsWith('"') && v.endsWith('"')) || (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    process.env[k] = v;
  }
}

process.env.STORAGE_MODE = 'supabase';
process.env.AI_ENABLED = 'true';

const { handleApiRequest } = await import('../server/app.js');
const { SupabaseRepository } = await import('../server/db/supabaseRepository.js');

const sampleJD = `FinSafe Cloud is hiring a Junior Security & GRC Analyst.
Responsibilities:
- Assist with mapping internal engineering controls to NIST CSF 2.0 and ISO 27001.
- Maintain quarterly third-party vendor Risk Assessment register.
Required: Risk Assessment, Security Controls, Compliance, Stakeholder Communication, SQL, REST APIs.
Preferred: OWASP Web Security, Python.`;

async function run() {
  console.log('1. Checking /api/health (STORAGE_MODE=supabase, AI_ENABLED=true)...');
  const health = await handleApiRequest({ method: 'GET', pathname: '/api/health', headers: {}, body: undefined });
  assert.equal(health.status, 200);
  const hBody = health.body as { storageMode: string; dbReachable: boolean; aiEnabled: boolean };
  assert.equal(hBody.storageMode, 'supabase');
  assert.equal(hBody.dbReachable, true, 'Supabase roles table unreachable — ensure migrations & seed.sql ran.');
  assert.equal(hBody.aiEnabled, true, 'AI_ENABLED must be true and GROQ_API_KEY configured.');

  const ts = Date.now();
  const emailA = `smoke_a_${ts}@example.com`;
  const emailB = `smoke_b_${ts}@example.com`;
  const pass = 'SmokeTestPass123!';

  async function signupOrCreateUser(email: string, name: string): Promise<{ token: string; userId: string }> {
    const res = await handleApiRequest({
      method: 'POST',
      pathname: '/api/auth/signup',
      headers: {},
      body: { email, password: pass, fullName: name, journeyMode: 'advance' },
    });
    const b = res.body as { token?: string; requiresEmailConfirmation?: boolean };
    if (res.status === 201 && b.token) {
      const login = await handleApiRequest({
        method: 'POST',
        pathname: '/api/auth/login',
        headers: {},
        body: { email, password: pass },
      });
      const lb = login.body as { token: string; profile: { id: string } };
      return { token: lb.token, userId: lb.profile.id };
    }
    if (b.requiresEmailConfirmation && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });
      const list = await admin.auth.admin.listUsers();
      const found = list.data.users.find((u) => u.email === email);
      if (found) await admin.auth.admin.updateUserById(found.id, { email_confirm: true });
      const login = await handleApiRequest({
        method: 'POST',
        pathname: '/api/auth/login',
        headers: {},
        body: { email, password: pass },
      });
      const lb = login.body as { token: string; profile: { id: string } };
      return { token: lb.token, userId: lb.profile.id };
    }
    throw new Error(`Signup/login failed for test user (status ${res.status})`);
  }

  console.log('2. Signup & login for User A and User B...');
  const userA = await signupOrCreateUser(emailA, 'Smoke User A');
  const userB = await signupOrCreateUser(emailB, 'Smoke User B');
  const authA = { authorization: `Bearer ${userA.token}` };
  const authB = { authorization: `Bearer ${userB.token}` };

  console.log('3. Onboarding persistence...');
  await handleApiRequest({
    method: 'PATCH',
    pathname: '/api/profile',
    headers: authA,
    body: { stageLabel: 'UG Year 4', weeklyHours: 10, timelineWeeks: 8, onboardingCompleted: true },
  });
  await handleApiRequest({
    method: 'POST',
    pathname: '/api/skills',
    headers: authA,
    body: { name: 'SQL', category: 'technical', level: 'intermediate', evidenceStatus: 'assessed', source: 'Smoke test', confidence: 0.8 },
  });
  const meA1 = await handleApiRequest({ method: 'GET', pathname: '/api/me', headers: authA, body: undefined });
  assert.equal((meA1.body as { profile: { weeklyHours: number } }).profile.weeklyHours, 10);

  console.log('4. Target Lab live Groq call + schema validation + repeat cache hit...');
  const tl1 = await handleApiRequest({
    method: 'POST',
    pathname: '/api/target-lab/analyze',
    headers: authA,
    body: { roleTitle: 'Junior Security & GRC Analyst', companyName: 'FinSafe Cloud', inputType: 'pasted_jd', rawJdText: sampleJD },
  });
  assert.equal(tl1.status, 200);
  const tl1Body = tl1.body as { jdAnalysis: { requirements: unknown[] }; aiMeta: { kind: string; fromCache?: boolean } };
  assert.equal(tl1Body.aiMeta.kind, 'ai', 'Expected live Groq response on first call');
  assert.ok(tl1Body.jdAnalysis.requirements.length >= 2);

  const tl2 = await handleApiRequest({
    method: 'POST',
    pathname: '/api/target-lab/analyze',
    headers: authA,
    body: { roleTitle: 'Junior Security & GRC Analyst', companyName: 'FinSafe Cloud', inputType: 'pasted_jd', rawJdText: sampleJD },
  });
  const tl2Body = tl2.body as { aiMeta: { kind: string; fromCache?: boolean } };
  assert.equal(tl2Body.aiMeta.fromCache, true, 'Expected deterministic ai_cache hit on repeat JD');

  console.log('5. Roadmap generation & Chat reading saved roadmap...');
  const rm = await handleApiRequest({ method: 'POST', pathname: '/api/roadmap/generate', headers: authA, body: {} });
  assert.equal(rm.status, 200);
  const chat = await handleApiRequest({
    method: 'POST',
    pathname: '/api/chat',
    headers: authA,
    body: { message: 'What should I work on this week?' },
  });
  assert.equal(chat.status, 200);
  const chatContent = (chat.body as { assistantMessage: { content: string } }).assistantMessage.content;
  assert.ok(chatContent.length > 20);

  console.log('6. Verifying quota counters persist in Supabase DB across separate repo instances...');
  const freshRepo = new SupabaseRepository({
    supabaseUrl: process.env.SUPABASE_URL!,
    supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
    serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
    userAccessToken: userA.token,
  });
  const today = new Date().toISOString().slice(0, 10);
  const dbUsage = await freshRepo.getAIUsage(userA.userId, today);
  assert.ok(dbUsage.user.requestsToday >= 1, 'Expected persisted DB AI usage count >= 1');

  console.log('7. Verifying Postgres RLS isolation between User A and User B...');
  const meB = await handleApiRequest({ method: 'GET', pathname: '/api/me', headers: authB, body: undefined });
  assert.equal((meB.body as { targetGoals: unknown[] }).targetGoals.length, 0);
  const clientB = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
    global: { headers: { Authorization: `Bearer ${userB.token}` } },
    auth: { persistSession: false },
  });
  const { data: leakedGoals } = await clientB.from('target_goals').select('id').eq('user_id', userA.userId);
  assert.equal((leakedGoals || []).length, 0, 'RLS must prevent User B from reading User A rows');

  console.log('8. Verifying AI_ENABLED=false fallback...');
  process.env.AI_ENABLED = 'false';
  const tlFallback = await handleApiRequest({
    method: 'POST',
    pathname: '/api/target-lab/analyze',
    headers: authB,
    body: { roleTitle: 'Backend Systems Engineer', inputType: 'pasted_jd', rawJdText: 'Required: Node.js, PostgreSQL, REST APIs.' },
  });
  assert.equal(tlFallback.status, 200);
  assert.equal((tlFallback.body as { aiMeta: { kind: string } }).aiMeta.kind, 'fallback');

  console.log('9. Cleaning up smoke test users...');
  await handleApiRequest({ method: 'DELETE', pathname: '/api/profile/account', headers: authA, body: undefined });
  await handleApiRequest({ method: 'DELETE', pathname: '/api/profile/account', headers: authB, body: undefined });

  console.log('✅ ALL 9 LIVE SUPABASE + GROQ SMOKE CHECKS PASSED!');
}

run().catch((err) => {
  console.error('❌ Smoke test failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
