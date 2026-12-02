// 截取初始视图与过滤迁移视图，用于人工视觉检查。
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

function findHeadlessShell() {
  const root = join(homedir(), '.cache/ms-playwright');
  if (!existsSync(root)) return undefined;
  for (const dir of readdirSync(root)) {
    if (!dir.startsWith('chromium_headless_shell-')) continue;
    const candidate = join(root, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
    if (existsSync(candidate)) return candidate;
  }
  return undefined;
}

const browser = await chromium.launch({
  headless: true,
  executablePath: findHeadlessShell(),
  args: ['--no-sandbox', '--no-proxy-server', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle' });
await page.waitForSelector('#archive-row-vol-0001');
await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/archive-initial.png' });

await page.locator('#archive-row-doc-0001-001-005').click();
await page.waitForTimeout(100);
await page.locator('.search-input').click();
await page.locator('.search-input').fill('龙井');
await page.waitForFunction(
  () => (document.querySelector('.status-bar')?.textContent ?? '').includes('焦点已移动到最近的可见'),
  null,
  { timeout: 5000 },
);
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/archive-filter.png' });

await page.locator('.search-input').fill('');
await page.getByRole('button', { name: '展开全部' }).click();
await page.waitForFunction(
  () => document.querySelector('[role="treegrid"]')?.getAttribute('aria-rowcount') === '100921',
  null,
  { timeout: 10000 },
);
await page.waitForTimeout(500);
await page.evaluate(() => {
  const viewport = document.querySelector('.tg-viewport');
  viewport.scrollTop = 120000;
});
await page.waitForTimeout(400);
await page.screenshot({ path: '/tmp/archive-expanded-scroll.png' });

await browser.close();
console.log('screenshots written: /tmp/archive-initial.png, /tmp/archive-filter.png, /tmp/archive-expanded-scroll.png');
