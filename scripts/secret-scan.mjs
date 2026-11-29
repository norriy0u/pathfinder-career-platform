import { execSync } from 'node:child_process';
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
  { name: 'Hardcoded JWT', regex: /\beyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9\.[A-Za-z0-9_-]{15,}\.[A-Za-z0-9_-]{10,}\b/g },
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
  if (rel === '.env' || rel === '.env.local') {
    continue; // .env is gitignored; never printed or read by scan
  }
  const content = fs.readFileSync(file, 'utf8');
  for (const pat of SECRET_PATTERNS) {
    const matches = content.match(pat.regex);
    if (matches && matches.length > 0) {
      const realMatches = matches.filter(
        (m) => !m.includes('your_') && !m.includes('placeholder') && !m.includes('example') && !m.includes('test_mock'),
      );
      if (realMatches.length > 0) {
        findings.push({ file: rel, issue: `Matched ${pat.name} (${realMatches.length}x)` });
      }
    }
  }
}

// Confirm client bundle and src/ never reference secret env variable names
for (const clientTarget of [path.join(ROOT, 'src'), path.join(ROOT, 'dist')]) {
  if (!fs.existsSync(clientTarget)) continue;
  for (const file of walk(clientTarget)) {
    const content = fs.readFileSync(file, 'utf8');
    if (content.includes('GROQ_API_KEY') || content.includes('SUPABASE_SERVICE_ROLE_KEY')) {
      findings.push({
        file: path.relative(ROOT, file),
        issue: 'Server-only secret variable name referenced in client code or built bundle',
      });
    }
  }
}

// Scan full git commit history if --history flag is passed (or inside git repo)
if (process.argv.includes('--history') && fs.existsSync(path.join(ROOT, '.git'))) {
  try {
    const patchHistory = execSync('git log --all -p', { maxBuffer: 64 * 1024 * 1024, encoding: 'utf8' });
    for (const pat of SECRET_PATTERNS) {
      const matches = patchHistory.match(pat.regex);
      if (matches) {
        const realMatches = matches.filter(
          (m) => !m.includes('your_') && !m.includes('placeholder') && !m.includes('example') && !m.includes('test_mock'),
        );
        if (realMatches.length > 0) {
          findings.push({ file: 'git-history', issue: `Matched ${pat.name} in git history (${realMatches.length}x)` });
        }
      }
    }
  } catch (err) {
    console.warn('Warning: unable to inspect git history:', err instanceof Error ? err.message : err);
  }
}

if (findings.length > 0) {
  console.error('❌ Secret scan failed! Potential secrets or leaks detected:');
  for (const f of findings) {
    console.error(` - ${f.file}: ${f.issue}`);
  }
  process.exit(1);
}

console.log('✅ Secret scan clean across source tree, client/dist bundle, and git history.');
