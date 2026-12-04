// Records a read-only tour of the running local stack as a video and screenshots, for demonstration rehearsal.
// Usage (stack running, demo data seeded, DEMO_PASSWORD in .env):  node scripts/demo-capture.mjs
// It signs in as each of the six synthetic accounts in turn, opens every workspace, and runs one planning calculation, which reads
// data and writes nothing. It is NOT a learner demonstration: assessment demonstration rows need the learner to explain and change code.
import { existsSync, mkdirSync, renameSync, readdirSync, statSync } from 'node:fs';
import { chromium } from '@playwright/test';

if (existsSync('.env')) process.loadEnvFile();
const password = process.env.DEMO_PASSWORD;
if (!password) throw new Error('Run node scripts/init-env.mjs and seed the demo data first.');
const base = process.env.BASE_URL ?? 'http://127.0.0.1:8115';
if (!/^https?:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(base) && !process.env.ALLOW_REMOTE_DEMO) throw new Error('Refusing a non-local target; the demo accounts must never exist on a hosted environment.');
const out = 'evidence/demo';
mkdirSync(out + '/shots', { recursive: true });

const tour = [
  { role: 'finance', views: ['Executive', 'Procurement'] },
  { role: 'procurement', views: ['Procurement'] },
  { role: 'supplier', views: ['Supplier portal'] },
  { role: 'warehouse', views: ['Warehouse', 'Work orders', 'Dispatch'] },
  { role: 'planner', views: ['Production planning', 'Work orders'], plan: true },
  { role: 'quality', views: ['Quality inspection'] }
];
const channel = process.platform === 'win32' && !process.env.PLAYWRIGHT_CHROMIUM ? 'msedge' : undefined;
const browser = await chromium.launch({ headless: true, channel });
const context = await browser.newContext({ baseURL: base, viewport: { width: 1280, height: 800 }, recordVideo: { dir: out + '/raw', size: { width: 1280, height: 800 } } });
const page = await context.newPage();
const pause = ms => page.waitForTimeout(ms);
const done = [];
for (const step of tour) {
  await page.goto('/');
  await page.getByLabel('Email').fill(step.role + '@demo.supplysphere.test');
  await page.getByLabel('Password').fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  const nav = page.getByRole('navigation', { name: 'Workspaces' });
  await nav.waitFor();
  for (const view of step.views) {
    await nav.getByRole('button', { name: view, exact: true }).click();
    await page.getByRole('heading', { level: 1 }).first().waitFor();
    if (step.plan && view === 'Production planning') {
      await page.getByRole('combobox', { name: 'BOM revision', exact: true }).selectOption({ index: 1 });
      await page.getByRole('button', { name: 'Calculate requirements' }).click();
      await page.getByText('Capacity shortfall', { exact: true }).waitFor();
    }
    await pause(1500);
    const name = step.role + '-' + view.toLowerCase().replaceAll(' ', '-');
    await page.screenshot({ path: out + '/shots/' + name + '.png', fullPage: true });
    done.push(step.role + ' → ' + view);
  }
  await page.getByRole('button', { name: 'Sign out' }).click();
  await page.getByRole('heading', { name: 'Sign in' }).waitFor();
}
await page.goto('/api/v1/docs/');
await pause(2000);
await page.screenshot({ path: out + '/shots/swagger-ui.png' });
await context.close();
await browser.close();
const raw = readdirSync(out + '/raw').map(f => out + '/raw/' + f).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
renameSync(raw, out + '/tour.webm');
console.log(done.join('\n'));
console.log('Video:', out + '/tour.webm', Math.round(statSync(out + '/tour.webm').size / 1024) + ' KB');
