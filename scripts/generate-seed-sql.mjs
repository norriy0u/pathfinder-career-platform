import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const roles = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/roles.json'), 'utf8'));
const banks = JSON.parse(fs.readFileSync(path.join(ROOT, 'data/assessment_banks.json'), 'utf8'));

const esc = (s) => `'${String(s).replace(/'/g, "''")}'`;
const lines = [
  '-- ==============================================================================',
  '-- PATHFINDER Curated Knowledge Base Seed (auto-generated from data/*.json)',
  '-- Run after supabase/migrations/001_initial_schema.sql',
  '-- ==============================================================================',
  '',
  'BEGIN;',
  '',
];

for (const r of roles) {
  lines.push(
    `INSERT INTO public.roles (id, slug, title, family, domain, is_tech_role, coverage_depth, payload, source, last_verified, confidence)`,
    `VALUES (${esc(r.id)}, ${esc(r.slug)}, ${esc(r.title)}, ${esc(r.family)}, ${esc(r.domain)}, ${r.isTechRole}, ${esc(r.coverageDepth)}, ${esc(JSON.stringify(r))}::jsonb, ${esc(r.source)}, ${esc(r.lastVerified)}, ${esc(r.confidence)})`,
    `ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title, payload = EXCLUDED.payload, last_verified = EXCLUDED.last_verified;`,
    '',
  );
  lines.push(`DELETE FROM public.role_skills WHERE role_id = ${esc(r.id)};`);
  for (const rs of r.requiredSkills) {
    lines.push(
      `INSERT INTO public.role_skills (role_id, skill_name, normalized_name, importance, target_level, category, prerequisites, evidence_expectation)`,
      `VALUES (${esc(r.id)}, ${esc(rs.skillName)}, ${esc(rs.normalizedName)}, ${esc(rs.importance)}, ${esc(rs.targetLevel)}, ${esc(rs.category)}, ${esc(JSON.stringify(rs.prerequisites))}::jsonb, ${esc(rs.evidenceExpectation)});`,
    );
  }
  lines.push('');
}

lines.push(
  `INSERT INTO public.assessments (id, role_id, title, description, source, last_verified)`,
  `VALUES ('assess-core-multi', NULL, 'PATHFINDER Adaptive Role-Linked Skill Assessment', 'Adaptive scenario, practical challenge, and knowledge bank.', 'Curated PATHFINDER assessment bank', '2026-11-29')`,
  `ON CONFLICT (id) DO UPDATE SET title = EXCLUDED.title;`,
  '',
);

for (const item of banks) {
  lines.push(
    `INSERT INTO public.assessment_items (id, assessment_id, role_slug, skill_name, difficulty, item_type, payload)`,
    `VALUES (${esc(item.id)}, 'assess-core-multi', ${esc(item.roleSlug)}, ${esc(item.skillName)}, ${esc(item.difficulty)}, ${esc(item.itemType)}, ${esc(JSON.stringify(item))}::jsonb)`,
    `ON CONFLICT (id) DO UPDATE SET payload = EXCLUDED.payload;`,
  );
}

lines.push('', 'COMMIT;', '');
fs.writeFileSync(path.join(ROOT, 'supabase/seed.sql'), lines.join('\n'), 'utf8');
console.log(`Generated supabase/seed.sql (${roles.length} roles, ${banks.length} assessment items).`);
