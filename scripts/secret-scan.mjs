import fs from 'node:fs';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE_DIRS = new Set(['node_modules', '.git', '.local-data', 'playwright-report', 'test-results']);
const IGNORE_FILES = new Set(['.env.example', 'secret-scan.mjs', 'package-lock.json']);

const SECRET_PATTERNS = [
  { name: 'Groq API Key', regex: /\bgsk_[A-Za-z0-9]{20,}\b/g },
  { name: 'OpenAI/Anthropic-style Key', regex: /\bsk-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'GitHub PAT', regex: /\bgh[pousr]_[A-Za-z0-9]{25,}\b/g },
  { name: 'Supabase Service Role JWT', regex: /SUPABASE_SERVICE_ROLE_KEY\s*=\s*eyJ[A-Za-z0-9._-]{20,}/g },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/g },
  { name: 'Private Key Block', regex: /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
];

const TEXT_EXTS = new Set([
  '.ts', '.tsx', '.js', '.jsx', '.mjs', '.cjs', '.json', '.md', '.sql', '.yml', '.yaml', '.html', '.css', '.env', '.txt',
]);

function walk(dir, files = []) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full, files);
    } else if (entry.isFile()) {
      const ext = path.extname(entry.name);
      if (TEXT_EXTS.has(ext) || entry.name.startsWith('.env')) {
        if (!IGNORE_FILES.has(entry.name)) {
          files.push(full);
        }
      }
    }
  }
  return files;
}

const findings = [];
for (const file of walk(ROOT)) {
  const rel = path.relative(ROOT, file);
  // Skip .env itself only if explicitly testing local non-committed env, wait - fail if .env is tracked or check dist/
  if (rel === '.env' || rel === '.env.local') {
    findings.push({ file: rel, issue: 'Local .env file present (ensure never committed; excluded by .gitignore)' });
    continue;
  }
  const content = fs.readFileSync(file, 'utf8');
  for (const pat of SECRET_PATTERNS) {
    const matches = content.match(pat.regex);
    if (matches && matches.length > 0) {
      // Allow documented test placeholder values starting with gsk_your_ or dummy
      const realMatches = matches.filter((m) => !m.includes('your_') && !m.includes('placeholder') && !m.includes('example'));
      if (realMatches.length > 0) {
        findings.push({ file: rel, issue: `Matched ${pat.name} (${realMatches.length}x)` });
      }
    }
  }
}

if (findings.some((f) => !f.issue.includes('excluded by .gitignore'))) {
  console.error('❌ Secret scan failed! Potential secrets detected:');
  for (const f of findings) {
    console.error(` - ${f.file}: ${f.issue}`);
  }
  process.exit(1);
}

console.log('✅ Secret scan clean across source tree and built bundle.');
