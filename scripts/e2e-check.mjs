import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { setTimeout as delay } from 'node:timers/promises';
import { chromium } from 'playwright-core';

const PORT = Number(process.env.E2E_PORT ?? 5180);
const BASE_URL = `http://127.0.0.1:${PORT}`;
const SEARCH_QUERY = '3.1.1.1.1.1';
const TARGET_ID = 'outline-node-0212';
const KEY_NEXT_ID = 'outline-node-0213';
const DRAG_SOURCE_ID = 'outline-node-0005';
const DRAG_CHILD_ID = 'outline-node-0006';
const DROP_TARGET_ID = 'outline-node-0003';

const failures = [];
function check(name, condition, detail = '') {
  if (condition) {
    console.log(`✓ ${name}`);
  } else {
    failures.push(`${name}${detail ? ` — ${detail}` : ''}`);
    console.error(`✗ ${name}${detail ? ` — ${detail}` : ''}`);
  }
}

function launchOptions() {
  const defaultPath = chromium.executablePath();
  if (existsSync(defaultPath)) return {};
  const fallback = '/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
  return existsSync(fallback) ? { executablePath: fallback } : {};
}

async function startServer() {
  const viteEntry = new URL('../node_modules/vite/bin/vite.js', import.meta.url).pathname;
  const server = spawn(process.execPath, [viteEntry, '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
    cwd: process.cwd(),
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  let log = '';
  server.stdout.on('data', (chunk) => { log += chunk; });
  server.stderr.on('data', (chunk) => { log += chunk; });
  server.on('exit', (code) => {
    if (code !== 0) console.error(`Vite exited: ${code}\n${log}`);
  });

  for (let attempt = 0; attempt < 100; attempt += 1) {
    try {
      const response = await fetch(BASE_URL);
      if (response.ok) return server;
    } catch {
      await delay(100);
    }
  }
  server.kill('SIGTERM');
  throw new Error(`Dev server did not start at ${BASE_URL}\n${log}`);
}

const shadowState = () => {
  const app = document.querySelector('app-root');
  const panel = app?.shadowRoot?.querySelector('outline-panel');
  const documentView = app?.shadowRoot?.querySelector('document-view');
  const panelRoot = panel?.shadowRoot;
  const docRoot = documentView?.shadowRoot;
  const activeRow = panelRoot?.activeElement?.closest?.('[data-testid="outline-row"]') ?? null;
  return {
    rowCount: panelRoot?.querySelectorAll('[data-testid="outline-row"]').length ?? 0,
    headingCount: docRoot?.querySelectorAll('[data-testid="doc-heading"]').length ?? 0,
    activeFocusId: panelRoot?.activeElement?.getAttribute?.('data-node-id') ?? null,
    activeFocusTestId: panelRoot?.activeElement?.getAttribute?.('data-testid') ?? null,
    activeOutlineId: panelRoot?.querySelector('[data-testid="outline-row"][aria-selected="true"]')?.getAttribute('data-node-id') ?? null,
    activeBodyId: docRoot?.querySelector('[data-testid="doc-heading"].is-active')?.getAttribute('data-node-id') ?? null,
    searchValue: panelRoot?.querySelector('[data-testid="outline-search"]')?.value ?? '',
    clearVisible: Boolean(panelRoot?.querySelector('[data-testid="clear-search"]')),
    matchCount: panelRoot?.querySelector('[data-testid="match-count"]')?.textContent ?? '',
    rowInfo: (id) => {
      const row = panelRoot?.querySelector(`[data-testid="outline-row"][data-node-id="${id}"]`);
      const heading = docRoot?.querySelector(`[data-testid="doc-heading"][data-node-id="${id}"]`);
      const scroll = docRoot?.querySelector('[data-testid="document-scroll"]');
      if (!row || !heading || !scroll) return null;
      const scrollRect = scroll.getBoundingClientRect();
      const headingRect = heading.getBoundingClientRect();
      return {
        depth: row.dataset.depth,
        level: row.dataset.headingLevel,
        selected: row.getAttribute('aria-selected'),
        tag: heading.tagName,
        headingOffset: headingRect.top - scrollRect.top,
        rowInPanel: (() => {
          const panelScroll = panelRoot?.querySelector('[data-testid="outline-scroll"]');
          const rowRect = row.getBoundingClientRect();
          const panelRect = panelScroll.getBoundingClientRect();
          return rowRect.top >= panelRect.top - 2 && rowRect.bottom <= panelRect.bottom + 2;
        })(),
      };
    },
  };
};

async function waitForState(page, predicate, label, timeout = 8000) {
  await page.waitForFunction(predicate, null, { timeout });
  console.log(`✓ ${label}`);
}

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--force-color-profile=srgb'],
    ...launchOptions(),
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  const runtimeErrors = [];
  page.on('pageerror', (error) => runtimeErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error') runtimeErrors.push(`console.error: ${message.text()}`);
  });
  await page.addInitScript({
    content: `window.__outlineState = ${shadowState.toString()};`,
  });

  try {
    await page.goto(BASE_URL, { waitUntil: 'domcontentloaded', timeout: 30000 });
    await page.locator('[data-testid="outline-panel"]').waitFor({ timeout: 15000 });
    await waitForState(page, () => {
      const state = window.__outlineState();
      return state.rowCount > 0 && state.headingCount === 1236;
    }, 'Lit 页面渲染出 1236 个正文标题');

    const search = page.locator('[data-testid="outline-search"]');
    const targetRow = page.locator(`[data-testid="outline-row"][data-node-id="${TARGET_ID}"]`);
    const targetHeading = page.locator(`[data-testid="doc-heading"][data-node-id="${TARGET_ID}"]`);

    await search.fill(SEARCH_QUERY);
    await waitForState(page, () => window.__outlineState().matchCount === '1', '搜索唯一深层标题并显示 1 个结果');
    await targetRow.waitFor({ state: 'visible', timeout: 5000 });
    check('过滤结果包含完整祖先路径', await targetRow.isVisible());

    await targetRow.click();
    await expectClass(targetHeading, 'doc-heading is-active');
    await waitForState(page, () => {
      const info = window.__outlineState().rowInfo('outline-node-0212');
      return info && Math.abs(info.headingOffset - 20) < 45;
    }, '点击搜索结果后正文滚动到原标题');

    await page.locator('[data-testid="clear-search"]').click();
    await search.waitFor();
    await page.waitForFunction(() => window.__outlineState().searchValue === '');
    await waitForState(page, () => window.__outlineState().activeFocusId === 'outline-node-0212', '清空查询后键盘焦点恢复到原标题');
    await waitForState(page, () => window.__outlineState().activeOutlineId === 'outline-node-0212', '清空查询后大纲仍选中原标题');
    await waitForState(page, () => window.__outlineState().activeBodyId === 'outline-node-0212', '清空查询后正文仍定位原标题');

    const restoredInfo = await page.evaluate(() => window.__outlineState().rowInfo('outline-node-0212'));
    check('清空后原标题行仍在完整树中且可见', Boolean(restoredInfo?.rowInPanel), JSON.stringify(restoredInfo));
    check('清空后原标题正文保持 H6', restoredInfo?.tag === 'H6', restoredInfo?.tag);

    await page.keyboard.press('ArrowDown');
    await waitForState(page, () => window.__outlineState().activeFocusId === 'outline-node-0213', 'ArrowDown 将焦点移到下一条可见标题');
    await waitForState(page, () => window.__outlineState().activeBodyId === 'outline-node-0213', '键盘方向键同步正文高亮');
    const keyboardInfo = await page.evaluate(() => window.__outlineState().rowInfo('outline-node-0213'));
    check('键盘移动后目标正文滚动到视口顶部', Boolean(keyboardInfo && Math.abs(keyboardInfo.headingOffset - 20) < 45), JSON.stringify(keyboardInfo));

    await page.evaluate(() => {
      const app = document.querySelector('app-root');
      const doc = app.shadowRoot.querySelector('document-view');
      const scroll = doc.shadowRoot.querySelector('[data-testid="document-scroll"]');
      const heading = doc.shadowRoot.querySelector('[data-testid="doc-heading"][data-node-id="outline-node-0500"]');
      scroll.scrollTop = scroll.scrollTop + heading.getBoundingClientRect().top - scroll.getBoundingClientRect().top - 24;
    });
    await waitForState(page, () => window.__outlineState().activeOutlineId === 'outline-node-0500', '滚动正文反向同步大纲当前项');
    const focusAfterScroll = await page.evaluate(() => window.__outlineState().activeFocusId);
    check('正文滚动同步时不抢走大纲键盘焦点', focusAfterScroll === KEY_NEXT_ID, focusAfterScroll);

    await page.locator('[data-testid="reset-outline"]').click();
    await waitForState(page, () => window.__outlineState().activeOutlineId === 'outline-node-0001', '重置结构回到首个标题');
    await page.locator('[data-testid="expand-all"]').click();
    await waitForState(page, () => window.__outlineState().rowCount === 1236, '全部展开后渲染 1236 个大纲行');

    const dragHandle = page.locator(`[data-testid="outline-row"][data-node-id="${DRAG_SOURCE_ID}"] [data-drag-handle]`);
    const dropTarget = page.locator(`[data-testid="outline-row"][data-node-id="${DROP_TARGET_ID}"]`);
    await dragHandle.waitFor({ state: 'visible' });
    await dropTarget.waitFor({ state: 'visible' });
    await dragHandle.dragTo(dropTarget, { timeout: 15000 });

    await page.locator('[data-testid="status"]').filter({ hasText: '正文同步为 H4' }).waitFor({ timeout: 8000 });
    const dragInfo = await page.evaluate(() => window.__outlineState().rowInfo('outline-node-0005'));
    const childInfo = await page.evaluate(() => window.__outlineState().rowInfo('outline-node-0006'));
    check('跨级拖放后被拖标题大纲深度变为 3', dragInfo?.depth === '3', JSON.stringify(dragInfo));
    check('跨级拖放后被拖标题正文变为 H4', dragInfo?.tag === 'H4', dragInfo?.tag);
    check('拖拽子树后代正文层级一并变化为 H5', childInfo?.tag === 'H5', childInfo?.tag);
    check('拖放完成后焦点保持在被拖节点', (await page.evaluate(() => window.__outlineState().activeFocusId)) === 'outline-node-0005');

    check('浏览器无运行时错误', runtimeErrors.length === 0, runtimeErrors.join(' | '));
  } catch (error) {
    failures.push(`E2E 异常: ${error?.stack ?? error}`);
    console.error(error);
  } finally {
    await browser.close();
    server.kill('SIGTERM');
  }

  if (failures.length > 0) {
    console.error(`\nE2E failed: ${failures.length} issue(s)`);
    process.exitCode = 1;
  } else {
    console.log('\nAll E2E checks passed.');
  }
}

async function expectClass(locator, expectedClass) {
  await locator.waitFor({ state: 'visible', timeout: 8000 });
  const className = await locator.getAttribute('class');
  check(`正文标题 class 为 ${expectedClass}`, className === expectedClass, className ?? '');
}

main();
