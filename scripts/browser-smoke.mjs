// 端到端冒烟：真实 Chromium 验证 URL 双向同步、版本迁移、非法参数提示与历史语义。
// 运行：npm run build && node_modules/.bin/vite preview --host 127.0.0.1 --port 4181 --strictPort
// 然后：SMOKE_URL=http://127.0.0.1:4181/ node scripts/browser-smoke.mjs
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const BASE_URL = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/';
const HERE = dirname(fileURLToPath(import.meta.url));
const ARTIFACTS_DIR = join(HERE, '..', 'artifacts');
mkdirSync(ARTIFACTS_DIR, { recursive: true });

const failures = [];
const pageErrors = [];
const consoleErrors = [];

export function check(name, condition, extra = '') {
  const ok = Boolean(condition);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  | ${extra}` : ''}`);
  if (!ok) failures.push(name);
}

function findHeadlessShell() {
  const roots = [
    process.env.PLAYWRIGHT_BROWSERS_PATH,
    join(homedir(), '.cache', 'ms-playwright'),
    '/home/hj/.cache/ms-playwright',
    '/home/hj/.codex-relay-home-e4cvgqb2/.cache/ms-playwright',
    '/home/hj/.codex-relay-home-8fhp76ds/.cache/ms-playwright',
  ].filter(Boolean);
  for (const root of roots) {
    if (!existsSync(root)) continue;
    for (const dir of readdirSync(root)) {
      if (!dir.startsWith('chromium_headless_shell-')) continue;
      const candidate = join(root, dir, 'chrome-headless-shell-linux64', 'chrome-headless-shell');
      if (existsSync(candidate)) return candidate;
    }
  }
  return undefined;
}

/** 读取页面当前的规范化 UI 状态，用于刷新 / 分享 / 前进后退一致性对比。 */
async function readUiState(page) {
  return page.evaluate(() => {
    const checked = {};
    document.querySelectorAll('.facet-checkbox').forEach((cb) => {
      if (cb.checked) {
        const key = cb.dataset.facet;
        (checked[key] ??= []).push(cb.dataset.value);
      }
    });
    const activeSort = document.querySelector('th[aria-sort="ascending"], th[aria-sort="descending"]');
    const expanded = [...document.querySelectorAll('.expand-toggle[aria-expanded="true"]')]
      .map((button) => button.dataset.ticketId)
      .sort();
    return {
      query: document.querySelector('#query-input')?.value ?? '',
      checked,
      sort: activeSort
        ? { key: activeSort.dataset.sortKey, dir: activeSort.getAttribute('aria-sort') }
        : null,
      expanded,
      resultCount: document.querySelector('[data-testid="result-count"]')?.textContent?.replace(/\s+/g, ' ').trim() ?? '',
      search: window.location.search,
      historyLength: window.history.length,
    };
  });
}

function assertSameUiState(label, before, after) {
  const a = { query: before.query, checked: before.checked, sort: before.sort, expanded: before.expanded };
  const b = { query: after.query, checked: after.checked, sort: after.sort, expanded: after.expanded };
  check(`${label}：UI 状态完全一致`, JSON.stringify(a) === JSON.stringify(b), `\n  before=${JSON.stringify(a)}\n  after =${JSON.stringify(b)}`);
}

function trackPage(page) {
  page.on('pageerror', (error) => pageErrors.push(`${page.url()} :: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('favicon')) {
      consoleErrors.push(`${page.url()} :: ${message.text()}`);
    }
  });
}

async function newTrackedPage(context) {
  const page = await context.newPage();
  trackPage(page);
  return page;
}

async function main() {
  const shellPath = findHeadlessShell();
  console.log(`使用浏览器: ${shellPath ?? 'Playwright 默认 Chromium'}`);
  console.log(`目标地址: ${BASE_URL}`);
  const browser = await chromium.launch({
    headless: true,
    executablePath: shellPath,
    args: ['--no-sandbox', '--no-proxy-server', '--disable-dev-shm-usage'],
  });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  try {
    await scenarioLegacyMigration(context);
    await scenarioInvalidV2(context);
    const syncSnapshot = await scenarioHistorySync(context);
    await scenarioReloadAndShare(context, syncSnapshot);
    await scenarioBackForward(syncSnapshot);
    await scenarioKeywordAndActions(context);
    await scenarioHelp(context);
  } catch (error) {
    failures.push(`脚本异常: ${error instanceof Error ? error.stack ?? error.message : String(error)}`);
    console.error(error);
  } finally {
    await browser.close();
  }

  check('无未捕获页面错误', pageErrors.length === 0, pageErrors.join(' || ').slice(0, 500));
  check('无 console error', consoleErrors.length === 0, consoleErrors.join(' || ').slice(0, 500));

  console.log(`\n${failures.length === 0 ? 'ALL SMOKE CHECKS PASSED' : `${failures.length} CHECK(S) FAILED`}`);
  if (failures.length > 0) {
    for (const name of failures) console.error(` - ${name}`);
    process.exit(1);
  }
}

main().catch((error) => {
  console.error('冒烟脚本启动失败:', error);
  process.exit(2);
});

async function scenarioLegacyMigration(context) {
  const page = await newTrackedPage(context);
  const legacyUrl =
    BASE_URL +
    '?ver=1&kw=' + encodeURIComponent('发票') +
    '&st=new,doing,bogus,done&pr=med&cat=pay,acc,xxx&orderBy=time&order=descending' +
    '&expanded=1001,1002,9999,abcd';
  await page.goto(legacyUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('#query-input', { timeout: 10_000 });
  await page.waitForSelector('.notice-banner', { timeout: 5_000 });
  await page.waitForTimeout(150);

  const urlAfter = page.url();
  check('旧版链接加载后地址栏规范化为 v2', urlAfter.includes('v=2') && !urlAfter.includes('ver=1'), urlAfter);
  check('规范化 URL 已移除非法片段', ['bogus', 'xxx', '9999', 'abcd'].every((token) => !urlAfter.includes(token)), urlAfter);

  const state = await readUiState(page);
  check('迁移后关键字回填', state.query === '发票', state.query);
  check(
    '迁移后状态多选（new→open、done→resolved；doing/bogus 拒绝）',
    JSON.stringify([...(state.checked.status ?? [])].sort()) === JSON.stringify(['open', 'resolved']),
    JSON.stringify(state.checked.status),
  );
  check('迁移后优先级 med→normal', (state.checked.pri ?? []).includes('normal') && !(state.checked.pri ?? []).includes('med'), JSON.stringify(state.checked.pri));
  check(
    '迁移后分类 pay→billing、acc→account',
    (state.checked.cat ?? []).includes('billing') && (state.checked.cat ?? []).includes('account'),
    JSON.stringify(state.checked.cat),
  );
  check('迁移后排序 time/descending → created_at/desc', state.sort?.key === 'created_at' && state.sort?.dir === 'descending', JSON.stringify(state.sort));
  const migratedOpen = (new URL(page.url()).searchParams.get('open') ?? '').split(',').filter(Boolean).sort();
  check('迁移后展开 ID 写入规范 URL（1001/1002 → T-1001/T-1002）', JSON.stringify(migratedOpen) === JSON.stringify(['T-1001', 'T-1002']), page.url());

  const bannerText = (await page.locator('.notice-banner').textContent()) ?? '';
  check('迁移摘要提示存在', bannerText.includes('旧版 v1') || bannerText.includes('旧版链接已迁移'), bannerText.slice(0, 140));
  for (const token of ['doing', 'bogus', 'xxx', '9999', 'abcd']) {
    check(`无效旧参数 “${token}” 单独提示`, bannerText.includes(token), `banner 是否包含 ${token}`);
  }
  check('状态无效项逐条渲染（statuses 字段 ≥2）', await page.locator('.notice-item[data-notice-field="statuses"]').count() >= 2);
  check('展开无效项逐条渲染（expandedIds 字段 ≥2）', await page.locator('.notice-item[data-notice-field="expandedIds"]').count() >= 2);
  const chipsText = (await page.locator('.migration-field-chip').allTextContents()).join(' ');
  check('迁移明细包含 kw → query', chipsText.includes('kw') && chipsText.includes('query'));
  check('迁移明细包含 1001 → T-1001', chipsText.includes('1001') && chipsText.includes('T-1001'));
  await page.screenshot({ path: join(ARTIFACTS_DIR, '01-legacy-migration.png') });

  // 模拟同事在全新浏览器上下文打开同一条旧链接
  const freshContext = await context.browser().newContext({ viewport: { width: 1280, height: 800 } });
  await freshContext.grantPermissions(['clipboard-read', 'clipboard-write']);
  const sharePage = await newTrackedPage(freshContext);
  await sharePage.goto(legacyUrl, { waitUntil: 'networkidle' });
  await sharePage.waitForSelector('.notice-banner', { timeout: 5_000 });
  const shared = await readUiState(sharePage);
  const sharedOpen = (new URL(sharePage.url()).searchParams.get('open') ?? '').split(',').filter(Boolean).sort();
  check(
    '全新上下文打开旧链接：筛选/排序/展开状态一致',
    shared.query === '发票' &&
      JSON.stringify([...(shared.checked.status ?? [])].sort()) === JSON.stringify(['open', 'resolved']) &&
      shared.sort?.key === 'created_at' &&
      JSON.stringify(sharedOpen) === JSON.stringify(['T-1001', 'T-1002']),
    JSON.stringify({ ui: shared, open: sharedOpen }),
  );
  const sharedBanner = (await sharePage.locator('.notice-banner').textContent()) ?? '';
  check('全新上下文同样逐条提示无效项', sharedBanner.includes('bogus') && sharedBanner.includes('9999'));
  await sharePage.close();
  await freshContext.close();

  // 仅含展开项的旧链接：无筛选，迁移后的展开行应真实渲染
  await page.goto(BASE_URL + '?ver=1&expanded=1001,1002,9999,abcd', { waitUntil: 'networkidle' });
  await page.waitForSelector('.notice-banner', { timeout: 5_000 });
  await page.waitForFunction(
    () => document.querySelector('.expand-toggle[data-ticket-id="T-1001"]')?.getAttribute('aria-expanded') === 'true',
    null,
    { timeout: 5_000 },
  );
  const expandedOnly = await readUiState(page);
  check(
    '仅展开旧链接：T-1001/T-1002 迁移后处于展开态',
    JSON.stringify(expandedOnly.expanded) === JSON.stringify(['T-1001', 'T-1002']),
    JSON.stringify(expandedOnly.expanded),
  );
  check('迁移展开项的详情时间线渲染', (await page.locator('#detail-T-1002 .timeline').count()) === 1);
  const expandedBanner = (await page.locator('.notice-banner').textContent()) ?? '';
  check('展开迁移无效项 9999/abcd 单独提示', expandedBanner.includes('9999') && expandedBanner.includes('abcd'));
  await page.screenshot({ path: join(ARTIFACTS_DIR, '01b-legacy-expanded.png') });
  await page.close();
}

async function scenarioInvalidV2(context) {
  const page = await newTrackedPage(context);
  const invalidUrl =
    BASE_URL + '?v=2&status=bogus&sort=hack&dir=sideways&open=T-NOPE,T-9999&utm_source=share';
  await page.goto(invalidUrl, { waitUntil: 'networkidle' });
  await page.waitForSelector('.notice-banner', { timeout: 5_000 });
  await page.waitForTimeout(120);

  const state = await readUiState(page);
  check('非法 v2 链接：筛选回退默认（无勾选）', Object.keys(state.checked).length === 0, JSON.stringify(state.checked));
  check('非法排序回退 created_at/desc', state.sort?.key === 'created_at' && state.sort?.dir === 'descending', JSON.stringify(state.sort));
  check('非法展开 ID 全部忽略', state.expanded.length === 0, JSON.stringify(state.expanded));
  check('回退后显示全部 72 条', state.resultCount.includes('72'), state.resultCount);

  const text = (await page.locator('.notice-banner').textContent()) ?? '';
  for (const token of ['bogus', 'hack', 'sideways', 'T-NOPE', 'T-9999', 'utm_source']) {
    check(`非法参数 “${token}” 逐条提示`, text.includes(token));
  }
  check('提示区提供“复制清理后的链接”恢复动作', await page.locator('[data-action="copy-clean-link"]').count() === 1);

  await page.click('[data-action="copy-clean-link"]');
  await page.waitForSelector('[data-testid="copy-toast"].is-visible', { timeout: 5_000 });
  const clipboard = await page.evaluate(() => navigator.clipboard.readText()).catch(() => '');
  check('复制的清理链接为规范 ?v=2', clipboard === `${BASE_URL}?v=2`, `clipboard=${clipboard || '(读取失败)'}`);
  const toast = (await page.locator('[data-testid="copy-toast"]').textContent()) ?? '';
  check('复制反馈 Toast 可见', toast.includes('已复制'), toast.trim());

  await page.click('[data-action="dismiss-all-notices"]');
  await page.waitForTimeout(120);
  check('全部忽略后提示区消失', await page.locator('.notice-banner').count() === 0);
  await page.screenshot({ path: join(ARTIFACTS_DIR, '02-invalid-params.png') });
  await page.close();
}

async function scenarioHistorySync(context) {
  const page = await newTrackedPage(context);
  await page.goto(BASE_URL + '?v=2', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ticket-row', { timeout: 10_000 });
  await page.waitForFunction(() => document.querySelectorAll('.ticket-row').length === 72, null, { timeout: 5_000 });
  const hist0 = await page.evaluate(() => history.length);
  check('初始渲染 72 条工单', (await page.locator('.ticket-row').count()) === 72);

  const openCount = Number(
    await page.locator('label.facet-option:has(#facet-status-open) .facet-count').textContent(),
  );
  const statusValue = openCount > 0 ? 'open' : 'in_progress';
  await page.locator(`label.facet-option:has(#facet-status-${statusValue})`).click();
  await page.waitForFunction(
    (value) => new URL(location.href).searchParams.get('status') === value,
    statusValue,
    { timeout: 5_000 },
  );
  let hist = await page.evaluate(() => history.length);
  check('勾选状态：push 恰好一条历史', hist === hist0 + 1, `hist0=${hist0} hist=${hist}`);
  let state = await readUiState(page);
  check('状态勾选 UI 与 URL 一致', (state.checked.status ?? []).includes(statusValue), JSON.stringify(state.checked));

  let priValue = null;
  for (const code of ['urgent', 'high', 'normal', 'low']) {
    const count = Number(
      await page.locator(`label.facet-option:has(#facet-pri-${code}) .facet-count`).textContent(),
    );
    if (count > 0) {
      priValue = code;
      break;
    }
  }
  await page.locator(`label.facet-option:has(#facet-pri-${priValue})`).click();
  await page.waitForFunction(
    (value) => new URL(location.href).searchParams.get('pri') === value,
    priValue,
    { timeout: 5_000 },
  );
  hist = await page.evaluate(() => history.length);
  check('勾选优先级：再 push 一条历史', hist === hist0 + 2, `hist=${hist}`);

  await page.click('th[data-sort-key="title"] .sort-header');
  await page.waitForFunction(
    () => document.querySelector('th[data-sort-key="title"]')?.getAttribute('aria-sort') === 'ascending',
    null,
    { timeout: 5_000 },
  );
  hist = await page.evaluate(() => history.length);
  check('点击排序：push 一条且表头 aria-sort=ascending', hist === hist0 + 3, `hist=${hist}`);
  const sortParams = new URL(page.url()).searchParams;
  check('URL 写入 sort=title&dir=asc', sortParams.get('sort') === 'title' && sortParams.get('dir') === 'asc', page.url());

  const firstRowId = await page.locator('.ticket-row').first().getAttribute('data-ticket-id');
  await page.locator(`.expand-toggle[data-ticket-id="${firstRowId}"]`).click();
  await page.waitForFunction(
    (id) => document.querySelector(`.expand-toggle[data-ticket-id="${id}"]`)?.getAttribute('aria-expanded') === 'true',
    firstRowId,
    { timeout: 5_000 },
  );
  hist = await page.evaluate(() => history.length);
  check('展开行：push 一条且 aria-expanded=true', hist === hist0 + 4, `hist=${hist}`);
  const openParam = new URL(page.url()).searchParams.get('open') ?? '';
  check('URL open 参数包含展开 ID', openParam.split(',').includes(firstRowId), openParam);
  await page.waitForSelector(`#detail-${firstRowId} .timeline`, { timeout: 5_000 });

  const finalState = await readUiState(page);
  const finalUrl = page.url();
  await page.screenshot({ path: join(ARTIFACTS_DIR, '03-synced-state.png') });
  return { page, hist0, finalState, finalUrl, firstRowId, statusValue, priValue };
}

async function scenarioReloadAndShare(context, snap) {
  const { page, finalState, finalUrl } = snap;
  await page.reload({ waitUntil: 'networkidle' });
  await page.waitForSelector('.ticket-row', { timeout: 10_000 });
  await page.waitForTimeout(150);
  const reloaded = await readUiState(page);
  assertSameUiState('刷新后', finalState, reloaded);
  check('刷新后地址保持同一链接', page.url() === finalUrl, `${page.url()} || ${finalUrl}`);
  check('规范链接刷新后无提示横幅', await page.locator('.notice-banner').count() === 0);

  const freshContext = await context.browser().newContext({ viewport: { width: 1440, height: 900 } });
  const sharePage = await newTrackedPage(freshContext);
  await sharePage.goto(finalUrl, { waitUntil: 'networkidle' });
  await sharePage.waitForSelector('.ticket-row', { timeout: 10_000 });
  await sharePage.waitForTimeout(150);
  const shared = await readUiState(sharePage);
  assertSameUiState('分享链接（全新上下文）', finalState, shared);
  check('分享链接打开后无提示横幅', await sharePage.locator('.notice-banner').count() === 0);
  await sharePage.screenshot({ path: join(ARTIFACTS_DIR, '04-shared-link.png') });
  await sharePage.close();
  await freshContext.close();
}

async function scenarioBackForward(snap) {
  const { page, hist0, firstRowId, statusValue, priValue } = snap;
  const expectedLength = hist0 + 4;

  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    (id) => document.querySelector(`.expand-toggle[data-ticket-id="${id}"]`)?.getAttribute('aria-expanded') === 'false',
    firstRowId,
    { timeout: 5_000 },
  );
  let state = await readUiState(page);
  check('后退到排序条目：标题排序仍在、展开已收起', state.sort?.key === 'title' && state.sort?.dir === 'ascending' && state.expanded.length === 0, JSON.stringify(state.sort));
  check('后退后筛选条件保留', (state.checked.status ?? []).includes(statusValue) && (state.checked.pri ?? []).includes(priValue), JSON.stringify(state.checked));
  check('后退遍历不增加历史长度', state.historyLength === expectedLength, `len=${state.historyLength} expected=${expectedLength}`);

  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('th[data-sort-key="title"]')?.getAttribute('aria-sort') === 'none',
    null,
    { timeout: 5_000 },
  );
  state = await readUiState(page);
  check('再后退：排序恢复默认 created_at/desc', state.sort?.key === 'created_at' && state.sort?.dir === 'descending', JSON.stringify(state.sort));
  check('再后退：状态与优先级仍保留', (state.checked.status ?? []).includes(statusValue) && (state.checked.pri ?? []).includes(priValue), JSON.stringify(state.checked));
  check('历史长度仍不变', state.historyLength === expectedLength, `len=${state.historyLength}`);

  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    (value) => new URL(location.href).searchParams.get('pri') === null,
    priValue,
    { timeout: 5_000 },
  );
  state = await readUiState(page);
  check('第三次后退：优先级移除、状态保留', !(state.checked.pri ?? []).includes(priValue) && (state.checked.status ?? []).includes(statusValue), JSON.stringify(state.checked));

  await page.goBack({ waitUntil: 'networkidle' });
  await page.waitForFunction(() => new URL(location.href).search === '?v=2', null, { timeout: 5_000 });
  state = await readUiState(page);
  check('第四次后退：回到初始 ?v=2 全默认', state.query === '' && Object.keys(state.checked).length === 0 && state.expanded.length === 0, JSON.stringify(state));
  check('连续后退后历史长度始终不变', state.historyLength === expectedLength, `len=${state.historyLength}`);

  await page.goForward({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    (value) => new URL(location.href).searchParams.get('status') === value,
    statusValue,
    { timeout: 5_000 },
  );
  await page.goForward({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    (value) => new URL(location.href).searchParams.get('pri') === value,
    priValue,
    { timeout: 5_000 },
  );
  await page.goForward({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    () => document.querySelector('th[data-sort-key="title"]')?.getAttribute('aria-sort') === 'ascending',
    null,
    { timeout: 5_000 },
  );
  await page.goForward({ waitUntil: 'networkidle' });
  await page.waitForFunction(
    (id) => document.querySelector(`.expand-toggle[data-ticket-id="${id}"]`)?.getAttribute('aria-expanded') === 'true',
    firstRowId,
    { timeout: 5_000 },
  );
  state = await readUiState(page);
  check(
    '四次前进后完整恢复最终状态（筛选+排序+展开）',
    (state.checked.status ?? []).includes(statusValue) &&
      (state.checked.pri ?? []).includes(priValue) &&
      state.sort?.key === 'title' &&
      state.sort?.dir === 'ascending' &&
      state.expanded.includes(firstRowId),
    JSON.stringify({ checked: state.checked, sort: state.sort, expanded: state.expanded }),
  );
  check('前进遍历同样不产生额外历史', state.historyLength === expectedLength, `len=${state.historyLength}`);
  await page.screenshot({ path: join(ARTIFACTS_DIR, '05-back-forward-restored.png') });
  await page.close();
}

async function scenarioKeywordAndActions(context) {
  const page = await newTrackedPage(context);
  await page.goto(BASE_URL + '?v=2', { waitUntil: 'networkidle' });
  await page.waitForSelector('.ticket-row', { timeout: 10_000 });
  const hist0 = await page.evaluate(() => history.length);

  await page.click('#query-input');
  await page.fill('#query-input', '退款');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === '退款', null, { timeout: 5_000 });
  let length = await page.evaluate(() => history.length);
  check('关键字输入走 replace：历史长度不变', length === hist0, `hist0=${hist0} len=${length}`);
  const countText = (await page.locator('[data-testid="result-count"]').textContent()).replace(/\s+/g, ' ').trim();
  check('关键字“退款”过滤生效且结果少于 72', /显示\s*\d+\s*\/\s*72/.test(countText) && !countText.includes('72 / 72'), countText);

  await page.fill('#query-input', '发票');
  await page.waitForFunction(() => new URL(location.href).searchParams.get('q') === '发票', null, { timeout: 5_000 });
  length = await page.evaluate(() => history.length);
  check('连续修改关键字仍不新增历史条目', length === hist0, `len=${length}`);

  await page.click('[data-action="reset-view"]');
  await page.waitForFunction(() => new URL(location.href).search === '?v=2', null, { timeout: 5_000 });
  length = await page.evaluate(() => history.length);
  check('重置视图 push 一条历史', length === hist0 + 1, `len=${length}`);
  const resetState = await readUiState(page);
  check(
    '重置后关键字清空、筛选清空、排序回默认、展开收起',
    resetState.query === '' && Object.keys(resetState.checked).length === 0 &&
      resetState.sort?.key === 'created_at' && resetState.sort?.dir === 'descending' &&
      resetState.expanded.length === 0,
    JSON.stringify(resetState),
  );

  await page.click('[data-action="expand-all"]');
  await page.waitForFunction(() => document.querySelectorAll('.expand-toggle[aria-expanded="true"]').length === 72, null, { timeout: 8_000 });
  length = await page.evaluate(() => history.length);
  check('展开全部 push 一条历史且 72 行全部展开', length === hist0 + 2, `len=${length}`);
  const openCount = (new URL(page.url()).searchParams.get('open') ?? '').split(',').filter(Boolean).length;
  check('URL open 参数包含 72 个 ID', openCount === 72, `openCount=${openCount}`);
  check('展开详情时间线渲染', await page.locator('#detail-T-1001 .timeline').count() === 1);

  await page.click('[data-action="collapse-all"]');
  await page.waitForFunction(() => document.querySelectorAll('.expand-toggle[aria-expanded="true"]').length === 0, null, { timeout: 5_000 });
  check('收起全部后无展开行', await page.locator('.expand-toggle[aria-expanded="true"]').count() === 0);
  await page.screenshot({ path: join(ARTIFACTS_DIR, '06-expanded-all.png') });
  await page.close();
}

async function scenarioHelp(context) {
  const page = await newTrackedPage(context);
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#query-input', { timeout: 10_000 });
  await page.click('[data-action="help"]');
  await page.waitForSelector('[role="dialog"]', { timeout: 5_000 });
  const dialogText = (await page.locator('[role="dialog"]').textContent()) ?? '';
  check('说明弹窗列出 v2 协议取值', dialogText.includes('status') && dialogText.includes('open / in_progress'));
  check('说明弹窗列出 v1 迁移规则', dialogText.includes('ver=1') && dialogText.includes('T-1001'));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(150);
  check('Escape 关闭说明弹窗', await page.locator('[role="dialog"]').count() === 0);
  await page.close();
}
