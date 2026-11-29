import fs from 'node:fs';
import path from 'node:path';

const files = [
  'data/resources.json',
  'data/research_sources.json',
  'data/opportunity_portals.json',
];

const entries = [];
for (const rel of files) {
  const arr = JSON.parse(fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8'));
  for (const item of arr) {
    const url = item.url || item.officialUrl;
    if (url) entries.push({ file: rel, id: item.id, title: item.title, url });
  }
}

let failures = 0;
for (const e of entries) {
  let resolved = false;
  for (let attempt = 0; attempt < 2 && !resolved; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      let res = await fetch(e.url, {
        method: 'HEAD',
        redirect: 'follow',
        signal: controller.signal,
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PATHFINDER-LinkCheck/1.0)' },
      });
      if (res.status === 405 || res.status === 403 || res.status === 400) {
        res = await fetch(e.url, {
          method: 'GET',
          redirect: 'follow',
          signal: controller.signal,
          headers: { 'User-Agent': 'Mozilla/5.0 (compatible; PATHFINDER-LinkCheck/1.0)' },
        });
      }
      clearTimeout(timer);
      const ok = res.status >= 200 && res.status < 400;
      if (ok || res.status === 403) {
        console.log(`${ok ? 'OK' : 'WARN'} [${res.status}] ${e.id} -> ${e.url}`);
        resolved = true;
      } else if (attempt === 1) {
        console.log(`WARN [${res.status}] ${e.id} -> ${e.url}`);
        failures++;
      }
    } catch (err) {
      clearTimeout(timer);
      if (attempt === 1) {
        console.error(`ERR  [FAIL] ${e.id} -> ${e.url}: ${err instanceof Error ? err.message : err}`);
        failures++;
      }
    }
  }
}

console.log(`Checked ${entries.length} curated URLs; hard failures=${failures}`);
if (failures > 0) process.exit(1);
