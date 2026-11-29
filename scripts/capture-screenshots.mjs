import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const outDir = path.resolve(process.cwd(), 'docs/screenshots');
fs.mkdirSync(outDir, { recursive: true });

const server = spawn('npx.cmd', ['tsx', 'server/dev-server.ts', '--serve-dist'], {
  cwd: process.cwd(),
  shell: true,
  env: {
    ...process.env,
    PREVIEW_PORT: '4174',
    AI_ENABLED: 'false',
    STORAGE_MODE: 'local',
    ENABLE_LIVE_OPPORTUNITIES: 'false',
  },
  stdio: 'pipe',
});

async function waitReady() {
  for (let i = 0; i < 40; i++) {
    try {
      const r = await fetch('http://127.0.0.1:4174/api/health');
      if (r.ok) return;
    } catch {
      // wait
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error('Server timeout');
}

async function settleAndDismissToasts(page) {
  await page.waitForLoadState('networkidle');
  const dismiss = page.getByRole('button', { name: 'Dismiss notification' });
  while ((await dismiss.count()) > 0) {
    await dismiss.first().click().catch(() => null);
    await page.waitForTimeout(100);
  }
  await page.waitForTimeout(300);
}

try {
  await waitReady();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 860 } });

  await page.goto('http://127.0.0.1:4174/');
  await settleAndDismissToasts(page);
  await page.screenshot({ path: path.join(outDir, 'landing.png') });

  await page.getByRole('button', { name: /Try Sample Persona/i }).click();
  await page.waitForURL(/\/target-lab/);
  await page.waitForSelector('text=Requirement-vs-Evidence Matrix');
  await settleAndDismissToasts(page);
  await page.screenshot({ path: path.join(outDir, 'target-lab.png') });

  await page.getByRole('link', { name: 'Roadmap' }).click();
  await page.waitForURL(/\/roadmap/);
  await page.waitForSelector('text=Adaptive Roadmap');
  await settleAndDismissToasts(page);
  await page.screenshot({ path: path.join(outDir, 'roadmap.png') });

  await page.getByRole('link', { name: 'Dashboard' }).click();
  await page.waitForURL(/\/dashboard/);
  await page.waitForSelector('text=Skill Evidence Ledger');
  await settleAndDismissToasts(page);
  await page.screenshot({ path: path.join(outDir, 'dashboard.png') });

  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.goto('http://127.0.0.1:4174/');
  await page.getByRole('button', { name: /Explore Undecided Demo/i }).click();
  await page.waitForURL(/\/discover/);
  await page.waitForSelector('text=Grounded Role Candidates');
  await settleAndDismissToasts(page);
  await page.screenshot({ path: path.join(outDir, 'discover.png') });

  await browser.close();
  console.log('Captured 5 settled screenshots to docs/screenshots/');
} finally {
  if (server.pid) {
    spawn('taskkill', ['/pid', String(server.pid), '/T', '/F'], { shell: true });
  }
  process.exit(0);
}
