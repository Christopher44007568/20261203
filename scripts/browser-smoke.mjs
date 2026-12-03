import { spawn } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import puppeteer from 'puppeteer-core';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const PORT = Number(process.env.SMOKE_PORT ?? 4317);
const BASE = process.env.BASE_URL ?? `http://127.0.0.1:${PORT}`;

function resolveChrome() {
  if (process.env.CHROME_PATH && existsSync(process.env.CHROME_PATH)) {
    return process.env.CHROME_PATH;
  }
  const cacheRoots = [
    join(process.env.HOME ?? '', '.cache', 'puppeteer', 'chrome'),
    '/home/hj/.cache/puppeteer/chrome',
    '/root/.cache/puppeteer/chrome',
  ];
  for (const puppeteerCache of cacheRoots) {
    if (!existsSync(puppeteerCache)) continue;
    for (const dir of readdirSync(puppeteerCache)) {
      const candidate = join(puppeteerCache, dir, 'chrome-linux64', 'chrome');
      if (existsSync(candidate)) return candidate;
    }
  }
  for (const candidate of [
    '/usr/bin/google-chrome',
    '/usr/bin/google-chrome-stable',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser',
  ]) {
    if (existsSync(candidate)) return candidate;
  }
  throw new Error('未找到 Chrome/Chromium，可通过 CHROME_PATH 指定');
}

const results = [];
function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`);
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function waitForSelector(page, selector, timeout = 8000) {
  await page.waitForSelector(selector, { timeout });
}

async function startPreviewServer() {
  if (process.env.BASE_URL) return null;
  const child = spawn(
    process.execPath,
    [
      join(ROOT, 'node_modules', 'vite', 'bin', 'vite.js'),
      'preview',
      '--host',
      '127.0.0.1',
      '--port',
      String(PORT),
      '--strictPort',
    ],
    { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] },
  );
  child.stdout.on('data', (chunk) => process.stdout.write(`[preview] ${chunk}`));
  child.stderr.on('data', (chunk) => process.stderr.write(`[preview] ${chunk}`));
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`${BASE}/`, { signal: AbortSignal.timeout(1000) });
      if (response.ok) return child;
    } catch {
      await sleep(250);
    }
  }
  child.kill();
  throw new Error('vite preview 未在限定时间内启动');
}

async function activeDataAction(page) {
  return page.evaluate(() => document.activeElement?.getAttribute('data-action') ?? null);
}

async function activeIsErrorPanel(page) {
  return page.evaluate(
    () => document.activeElement?.hasAttribute('data-error-panel') ?? false,
  );
}

async function activeIsMain(page) {
  return page.evaluate(() => document.activeElement?.id === 'main-content');
}

const server = await startPreviewServer();
const chromePath = resolveChrome();
console.log(`使用浏览器: ${chromePath}`);
console.log(`目标地址: ${BASE}`);

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox', '--no-proxy-server', '--disable-dev-shm-usage'],
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 860 });
const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') pageErrors.push(`console.error: ${message.text()}`);
});

try {
  // 0. 首页正常渲染，外壳导航完整。
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => /路由级错误恢复/.test(document.querySelector('h1')?.textContent ?? ''));
  check('首页标题渲染', await page.$('h1') !== null);
  check('页头主导航包含 5 个入口', (await page.$$eval('a.nav-link', (nodes) => nodes.length)) >= 5);
  check('主内容区可程序化聚焦（tabindex=-1）', await page.$eval('#main-content', (el) => el.hasAttribute('tabindex')));

  // 1. 权限不足 → 切换管理员 → 重试恢复；焦点落在主内容。
  await page.click('a.nav-link[href="/admin"]');
  await waitForSelector(page, '[data-error-panel][data-kind="forbidden"]');
  check('权限不足显示 forbidden 面板', await page.$eval('[data-error-panel]', (el) => el.dataset.kind === 'forbidden'));
  check('错误面板挂载后获得焦点', await activeIsErrorPanel(page));
  check('失败路由保留在地址栏', new URL(page.url()).pathname === '/admin');

  await page.click('.role-segment button:nth-child(2)');
  await page.click('[data-action="retry"]');
  await page.waitForFunction(() => /管理控制台/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('切换管理员后重试进入管理后台', await page.$('table.admin-table') !== null);
  check('重试恢复后焦点回到主内容区', await activeIsMain(page));
  check('恢复后错误面板已卸载', (await page.$('[data-error-panel]')) === null);

  // 2. 资源缺失 → 回退到项目列表（真实 history.back + popstate）。
  await page.click('a.nav-link[href="/projects"]');
  await waitForSelector(page, '.project-row');
  await page.click('a.project-row[href="/projects/999"]');
  await waitForSelector(page, '[data-error-panel][data-kind="not-found"]');
  check('资源缺失显示 not-found 面板', await page.$eval('[data-error-panel]', (el) => el.dataset.kind === 'not-found'));
  check('404 消息包含资源编号', await page.$eval('.error-message', (el) => /#999/.test(el.textContent)));

  await page.click('[data-action="back"]');
  await waitForSelector(page, '.project-list');
  check('回退经 history.back 回到项目列表', new URL(page.url()).pathname === '/projects');
  check('回退后焦点回到主内容区', await activeIsMain(page));

  // 3. 直接进入 404 路由 → 回到首页。
  await page.goto(`${BASE}/projects/999`, { waitUntil: 'networkidle0' });
  await waitForSelector(page, '[data-error-panel][data-kind="not-found"]');
  await page.click('[data-action="home"]');
  await page.waitForFunction(() => /路由级错误恢复/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('错误页“回到首页”导航到 /', new URL(page.url()).pathname === '/');
  check('回到首页后无错误面板', (await page.$('[data-error-panel]')) === null);

  // 4. 模块加载失败（可恢复）：两次失败后第三次重试成功；外壳节点保持。
  await page.goto(`${BASE}/lab/module-retry`, { waitUntil: 'networkidle0' });
  await waitForSelector(page, '[data-error-panel][data-kind="module-load"]');
  await page.evaluate(() => {
    document.querySelector('header.site-header')?.setAttribute('data-shell-marker', 'kept');
  });
  check('模块失败显示 module-load 面板', await page.$eval('[data-error-panel]', (el) => el.dataset.kind === 'module-load'));
  check('模块错误面板获得焦点', await activeIsErrorPanel(page));

  await page.click('[data-action="retry"]');
  await waitForSelector(page, '[data-error-panel][data-retries="1"]');
  check('第一次重试仍失败并显示剩余次数', await page.$eval('[data-action="retry"]', (el) => /剩余 2 次/.test(el.textContent)));

  await page.click('[data-action="retry"]');
  await page.waitForFunction(() => /失败模块已重新加载/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('第二次重试后失败模块恢复渲染', await page.$('[data-call-log] li.ok') !== null);
  check('重试只刷新模块：页头外壳节点未重建', await page.$eval('header.site-header', (el) => el.dataset.shellMarker === 'kept'));
  check('模块恢复后焦点回到主内容区', await activeIsMain(page));

  // 5. 持续失败：3 次重试封顶，焦点转到整应用重载动作，随后回首页。
  await page.goto(`${BASE}/lab/module-stuck`, { waitUntil: 'networkidle0' });
  await waitForSelector(page, '[data-error-panel][data-kind="module-load"]');
  await page.click('[data-action="retry"]');
  await waitForSelector(page, '[data-error-panel][data-retries="1"]');
  await page.click('[data-action="retry"]');
  await waitForSelector(page, '[data-error-panel][data-retries="2"]');
  await page.click('[data-action="retry"]');
  await waitForSelector(page, '[data-error-panel][data-exhausted="true"]');
  check('连续 3 次失败后进入封顶态', await page.$('[data-action="reload-app"]') !== null);
  check('封顶说明提示停止无限重试', await page.$eval('.cap-note', (el) => /已连续重试 3 次/.test(el.textContent)));
  check('封顶后重试按钮标记 aria-disabled', await page.$eval('[data-action="retry"]', (el) => el.getAttribute('aria-disabled') === 'true'));
  await sleep(50);
  check('封顶后焦点移动到“重新加载整个应用”', (await activeDataAction(page)) === 'reload-app');

  await page.click('[data-action="home"]');
  await page.waitForFunction(() => /路由级错误恢复/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('封顶错误页可离开并回到首页', new URL(page.url()).pathname === '/');

  // 6. 浏览器后退离开错误页：popstate 回到演练索引。
  await page.click('a.nav-link[href="/lab"]');
  await waitForSelector(page, 'a.scenario-card[href="/lab/module-stuck"]');
  await page.click('a.scenario-card[href="/lab/module-stuck"]');
  await waitForSelector(page, '[data-error-panel]');
  await page.goBack({ waitUntil: 'networkidle0' });
  await page.waitForFunction(() => /故障演练场/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('浏览器后退离开错误页回到 /lab', new URL(page.url()).pathname === '/lab');
  check('后退后错误面板消失', (await page.$('[data-error-panel]')) === null);
  check('浏览器后退后焦点回到主内容区', await activeIsMain(page));

  // 7. 未知异常一次重试恢复。
  await page.goto(`${BASE}/lab/unknown`, { waitUntil: 'networkidle0' });
  await waitForSelector(page, '[data-error-panel][data-kind="unknown"]');
  await page.click('[data-action="retry"]');
  await page.waitForFunction(() => /数据加载在重试后成功/.test(document.querySelector('h1')?.textContent ?? ''), { timeout: 8000 });
  check('未知异常重试后恢复', await page.$('[data-call-log] li.ok') !== null);

  await sleep(300);
  check('全程无未捕获页面错误', pageErrors.length === 0, pageErrors.slice(0, 3).join(' | '));
} catch (error) {
  check('冒烟脚本执行异常', false, error?.stack ?? String(error));
  await page.screenshot({ path: join(ROOT, 'artifacts', 'smoke-failure.png'), fullPage: true }).catch(() => {});
} finally {
  await browser.close();
  if (server) server.kill();
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} 项通过`);
process.exit(failed.length === 0 ? 0 : 1);
