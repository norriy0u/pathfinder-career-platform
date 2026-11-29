/**
 * Live Smoke Test Script for PATHFINDER (Supabase + Groq).
 * Never prints secrets or tokens. Reads .env locally and verifies:
 *  1. Health endpoint in STORAGE_MODE=supabase + AI_ENABLED=true
 *  2. Signup / Login for User A & User B (plus reload persistence)
 *  3. Target Lab with sample JD (fresh live Groq + Zod validation + repeat cache hit)
 *  4. Roadmap generation + Chat using saved roadmap
 *  5. Quota counters persisting in DB across separate SupabaseRepository instances
 *  6. Strict RLS isolation between User A and User B
 *  7. AI_ENABLED=false fallback labelled "Rule-based (no AI)" & graceful 429 handling
 *  8. Live Opportunities (Remotive/Arbeitnow or soft fallback to curated portals)
 *  9. Clean deletion of throwaway test users & test cache entries in finally block
 */
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';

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
const { normalizeSupabaseUrl } = await import('../server/config/env.js');
const { buildNormalizedCacheKey } = await import('../server/ai/cache.js');
const { SupabaseRepository } = await import('../server/db/supabaseRepository.js');
const { callGroqStructured } = await import('../server/ai/client.js');

if (process.env.SUPABASE_URL) {
  process.env.SUPABASE_URL = normalizeSupabaseUrl(process.env.SUPABASE_URL);
}

async function run() {
  let authA: { authorization: string } | null = null;
  let authB: { authorization: string } | null = null;
  let userAId = '';
  let userBId = '';
  const createdCacheKeys: string[] = [];

  try {
    console.log('1. Checking /api/health (STORAGE_MODE=supabase, AI_ENABLED=true)...');
    const health = await handleApiRequest({ method: 'GET', pathname: '/api/health', headers: {}, body: undefined });
    assert.equal(health.status, 200);
    const hBody = health.body as {
      storageMode: string;
      dbReachable: boolean;
      aiEnabled: boolean;
      models: { primary: string; fast: string };
    };
    console.log('   Health:', { storageMode: hBody.storageMode, dbReachable: hBody.dbReachable, aiEnabled: hBody.aiEnabled, models: hBody.models });
    assert.equal(hBody.storageMode, 'supabase');
    assert.equal(hBody.dbReachable, true, 'Supabase roles table unreachable — ensure 001_initial_schema.sql & seed.sql ran.');
    assert.equal(hBody.aiEnabled, true, 'AI_ENABLED must be true and GROQ_API_KEY configured.');

    const ts = Date.now();
    // Use unique gmail-style or domain email allowed by Supabase email validation
    const emailA = `smoke.a.${ts}@gmail.com`;
    const emailB = `smoke.b.${ts}@gmail.com`;
    const pass = `SmokePass_${crypto.randomBytes(6).toString('hex')}!`;

    async function signupOrCreateUser(email: string, name: string): Promise<{ token: string; userId: string }> {
      const res = await handleApiRequest({
        method: 'POST',
        pathname: '/api/auth/signup',
        headers: {},
        body: { email, password: pass, fullName: name, journeyMode: 'advance' },
      });
      const b = res.body as { token?: string; requiresEmailConfirmation?: boolean; error?: string };
      if (res.status === 201 && b.token) {
        const login = await handleApiRequest({
          method: 'POST',
          pathname: '/api/auth/login',
          headers: {},
          body: { email, password: pass },
        });
        assert.equal(login.status, 200, `Login failed: ${JSON.stringify(login.body)}`);
        const lb = login.body as { token: string; profile: { id: string } };
        return { token: lb.token, userId: lb.profile.id };
      }
      if (b.requiresEmailConfirmation && process.env.SUPABASE_SERVICE_ROLE_KEY) {
        const admin = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY, {
          auth: { persistSession: false },
        });
        const list = await admin.auth.admin.listUsers({ perPage: 200 });
        const found = list.data.users.find((u) => u.email?.toLowerCase() === email.toLowerCase());
        if (!found) throw new Error('User created with email confirmation but not found via admin API');
        await admin.auth.admin.updateUserById(found.id, { email_confirm: true });
        const login = await handleApiRequest({
          method: 'POST',
          pathname: '/api/auth/login',
          headers: {},
          body: { email, password: pass },
        });
        assert.equal(login.status, 200, `Confirmed login failed: ${JSON.stringify(login.body)}`);
        const lb = login.body as { token: string; profile: { id: string } };
        return { token: lb.token, userId: lb.profile.id };
      }
      throw new Error(`Signup/login failed (status ${res.status}): ${b.error || 'unknown error'}`);
    }

    console.log('2. Signup & login for User A and User B...');
    const userA = await signupOrCreateUser(emailA, 'Smoke User A');
    const userB = await signupOrCreateUser(emailB, 'Smoke User B');
    userAId = userA.userId;
    userBId = userB.userId;
    authA = { authorization: `Bearer ${userA.token}` };
    authB = { authorization: `Bearer ${userB.token}` };

    console.log('3. Onboarding persistence (fresh DB read after reload)...');
    const patchRes = await handleApiRequest({
      method: 'PATCH',
      pathname: '/api/profile',
      headers: authA,
      body: { stageLabel: 'UG Year 4', weeklyHours: 10, timelineWeeks: 8, onboardingCompleted: true },
    });
    assert.equal(patchRes.status, 200);
    const skRes = await handleApiRequest({
      method: 'POST',
      pathname: '/api/skills',
      headers: authA,
      body: { name: 'SQL', category: 'technical', level: 'intermediate', evidenceStatus: 'assessed', source: 'Smoke test', confidence: 0.8 },
    });
    assert.equal(skRes.status, 201);

    // Verify fresh read via /api/me & new SupabaseRepository instance
    const meA1 = await handleApiRequest({ method: 'GET', pathname: '/api/me', headers: authA, body: undefined });
    assert.equal(meA1.status, 200);
    assert.equal((meA1.body as { profile: { weeklyHours: number; onboardingCompleted: boolean } }).profile.weeklyHours, 10);
    assert.equal((meA1.body as { profile: { onboardingCompleted: boolean } }).profile.onboardingCompleted, true);
    assert.ok((meA1.body as { skills: unknown[] }).skills.length >= 1);

    console.log('4. Target Lab live Groq call + schema validation + repeat cache hit...');
    // Unique suffix on company ensures first call always hits live Groq (cache miss), second hits ai_cache
    const companyRun = `FinSafe Cloud Smoke-${ts}`;
    const sampleJD = `${companyRun} is hiring a Junior Security & GRC Analyst.
Responsibilities:
- Assist with mapping internal engineering controls to NIST CSF 2.0 and ISO 27001.
- Maintain quarterly third-party vendor Risk Assessment register.
Required: Risk Assessment, Security Controls, Compliance, Stakeholder Communication, SQL, REST APIs.
Preferred: OWASP Web Security, Python.`;

    const tl1 = await handleApiRequest({
      method: 'POST',
      pathname: '/api/target-lab/analyze',
      headers: authA,
      body: { roleTitle: 'Junior Security & GRC Analyst', companyName: companyRun, inputType: 'pasted_jd', rawJdText: sampleJD },
    });
    createdCacheKeys.push(
      buildNormalizedCacheKey('jd_extract_v1', {
        roleTitle: 'Junior Security & GRC Analyst',
        companyName: companyRun,
        text: sampleJD,
      }),
    );
    assert.equal(tl1.status, 200, `Target Lab failed: ${JSON.stringify(tl1.body)}`);
    const tl1Body = tl1.body as {
      jdAnalysis: { requirements: { provenance: { label: string } }[]; provenance: { label: string } };
      aiMeta: { kind: string; model?: string; fromCache?: boolean; reason?: string };
    };
    console.log('   Target Lab call 1 aiMeta:', tl1Body.aiMeta);
    assert.equal(tl1Body.aiMeta.kind, 'ai', `Expected live Groq AI call, got fallback: ${tl1Body.aiMeta.reason}`);
    assert.notEqual(tl1Body.aiMeta.fromCache, true);
    assert.equal(tl1Body.jdAnalysis.provenance.label, 'AI-generated suggestion');
    assert.ok(tl1Body.jdAnalysis.requirements.length >= 2);

    const tl2 = await handleApiRequest({
      method: 'POST',
      pathname: '/api/target-lab/analyze',
      headers: authA,
      body: { roleTitle: 'Junior Security & GRC Analyst', companyName: companyRun, inputType: 'pasted_jd', rawJdText: sampleJD },
    });
    const tl2Body = tl2.body as { aiMeta: { kind: string; fromCache?: boolean } };
    console.log('   Target Lab call 2 aiMeta:', tl2Body.aiMeta);
    assert.equal(tl2Body.aiMeta.kind, 'ai');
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
    const chatBody = chat.body as {
      assistantMessage: { content: string; contextUsed?: string[] };
      aiMeta: { kind: string; reason?: string };
    };
    console.log('   Chat aiMeta:', chatBody.aiMeta, 'contextUsed:', chatBody.assistantMessage.contextUsed);
    assert.ok(chatBody.assistantMessage.content.length > 20);
    assert.ok((chatBody.assistantMessage.contextUsed || []).some((c) => c.includes('Active roadmap')));

    console.log('6. Verifying quota counters persist in Supabase DB across separate repo instances...');
    const freshRepo = new SupabaseRepository({
      supabaseUrl: process.env.SUPABASE_URL!,
      supabaseAnonKey: process.env.SUPABASE_ANON_KEY!,
      serviceRoleKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
      userAccessToken: userA.token,
    });
    const today = new Date().toISOString().slice(0, 10);
    const dbUsage = await freshRepo.getAIUsage(userA.userId, today);
    console.log('   Persisted DB usage for User A:', dbUsage.user);
    assert.ok(dbUsage.user.requestsToday >= 1, 'Expected persisted DB AI usage count >= 1');
    assert.ok(dbUsage.user.tokensToday > 0, 'Expected persisted DB token count > 0');
    if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const rpmKey = `rl:rpm:${userA.userId}`;
      createdCacheKeys.push(rpmKey);
      const rpmStored = await freshRepo.getAICache<{ timestamps: number[] }>(rpmKey);
      assert.ok((rpmStored?.timestamps?.length || 0) >= 1, 'Expected DB-persisted RPM burst timestamps in ai_cache');
    }

    console.log('7. Verifying Postgres RLS isolation between User A and User B...');
    const meB = await handleApiRequest({ method: 'GET', pathname: '/api/me', headers: authB, body: undefined });
    assert.equal((meB.body as { targetGoals: unknown[] }).targetGoals.length, 0);
    const clientB = createClient(process.env.SUPABASE_URL!, process.env.SUPABASE_ANON_KEY!, {
      global: { headers: { Authorization: `Bearer ${userB.token}` } },
      auth: { persistSession: false },
    });
    const { data: leakedGoals, error: leakedGoalsErr } = await clientB
      .from('target_goals')
      .select('id')
      .eq('user_id', userA.userId);
    const { data: leakedSkills, error: leakedSkillsErr } = await clientB
      .from('skills')
      .select('id')
      .eq('user_id', userA.userId);
    assert.equal(leakedGoalsErr, null, `Unexpected RLS query error: ${leakedGoalsErr?.message}`);
    assert.equal(leakedSkillsErr, null, `Unexpected RLS query error: ${leakedSkillsErr?.message}`);
    assert.equal((leakedGoals || []).length, 0, 'RLS must prevent User B from reading User A target_goals');
    assert.equal((leakedSkills || []).length, 0, 'RLS must prevent User B from reading User A skills');

    console.log('8. Verifying AI_ENABLED=false fallback ("Rule-based (no AI)") & graceful 429 handling...');
    process.env.AI_ENABLED = 'false';
    const tlFallback = await handleApiRequest({
      method: 'POST',
      pathname: '/api/target-lab/analyze',
      headers: authB,
      body: { roleTitle: 'Backend Systems Engineer', inputType: 'pasted_jd', rawJdText: 'Required: Node.js, PostgreSQL, REST APIs.' },
    });
    assert.equal(tlFallback.status, 200);
    const tlFbBody = tlFallback.body as {
      jdAnalysis: { provenance: { label: string } };
      aiMeta: { kind: string };
    };
    assert.equal(tlFbBody.aiMeta.kind, 'fallback');
    assert.equal(tlFbBody.jdAnalysis.provenance.label, 'Rule-based (no AI)');

    process.env.AI_ENABLED = 'true';
    const r429 = await callGroqStructured({
      taskType: 'chat',
      systemPrompt: 'sys',
      userPrompt: 'usr',
      schemaName: 'smoke_429',
      jsonSchema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
      zodSchema: z.object({ ok: z.boolean() }),
      fetchImpl: async () => new Response('Rate limited', { status: 429, headers: { 'retry-after': '9' } }),
    });
    assert.equal(r429.meta.kind, 'fallback');
    if (r429.meta.kind === 'fallback') {
      assert.equal(r429.meta.retryAfterSeconds, 9);
    }

    console.log('9. Checking /api/opportunities (Remotive/Arbeitnow or soft fallback to curated portals)...');
    const oppRes = await handleApiRequest({ method: 'GET', pathname: '/api/opportunities', headers: authA, body: undefined });
    assert.equal(oppRes.status, 200);
    const oppBody = oppRes.body as { liveStatusNote: string; items: { sourceName: string; officialUrl: string; isFallbackSearchStrategy: boolean }[] };
    console.log('   Opportunities note:', oppBody.liveStatusNote, `(${oppBody.items.length} items)`);
    assert.ok(oppBody.items.some((i) => i.isFallbackSearchStrategy && i.officialUrl.startsWith('https://')));

    console.log('✅ ALL 9 LIVE SUPABASE + GROQ SMOKE CHECKS PASSED!');
  } finally {
    console.log('10. Cleaning up throwaway smoke-test users and cache entries...');
    if (authA) await handleApiRequest({ method: 'DELETE', pathname: '/api/profile/account', headers: authA, body: undefined }).catch(() => null);
    if (authB) await handleApiRequest({ method: 'DELETE', pathname: '/api/profile/account', headers: authB, body: undefined }).catch(() => null);

    if (process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY) {
      const admin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
        auth: { persistSession: false },
      });
      if (userAId) await admin.auth.admin.deleteUser(userAId).catch(() => null);
      if (userBId) await admin.auth.admin.deleteUser(userBId).catch(() => null);
      for (const key of createdCacheKeys) {
        try {
          await admin.from('ai_cache').delete().eq('cache_key', key);
        } catch {
          // ignore cleanup failure
        }
      }
      // Also verify throwaway profiles are absent
      if (userAId && userBId) {
        const { data: leftover } = await admin.from('profiles').select('id').in('id', [userAId, userBId]);
        console.log('   Cleanup leftover profiles count:', (leftover || []).length);
      }
    }
  }
}

run().catch((err) => {
  console.error('❌ Smoke test failed:', err instanceof Error ? err.message : err);
  process.exit(1);
});
