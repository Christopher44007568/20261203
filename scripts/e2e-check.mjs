// 端到端自检：真实 Chromium 验证
// 1) 初始规模与统计  2) 横向/纵向滚动后连线锚点精度
// 3) 拖拽建立映射（含冲突提示、多源汇聚）  4) 筛选隐藏映射保留与统计
// 5) 点击连线模式  6) 抽屉内转换规则解除冲突  7) 控制台零错误
// 运行：npm run build && npm run e2e
import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright-core';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PORT = Number(process.env.E2E_PORT ?? 4199);
const BASE = process.env.E2E_BASE ?? `http://127.0.0.1:${PORT}/`;
const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  '/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  '/home/hj/.codex-relay-home-e782e7c8/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
].filter(Boolean);
const CHROME = CHROME_CANDIDATES.find((p) => existsSync(p));
const artifactDir = resolve(root, 'artifacts');
mkdirSync(artifactDir, { recursive: true });

const checks = [];
const failures = [];
function check(name, condition, detail = '') {
  const ok = Boolean(condition);
  checks.push({ name, ok, detail: String(detail) });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  | ${detail}` : ''}`);
  if (!ok) failures.push(`${name} ${detail}`);
}

async function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(url);
      if (res.ok) return;
    } catch {
      /* 服务器尚未启动 */
    }
    await new Promise((r) => setTimeout(r, 300));
  }
  throw new Error(`preview server not reachable at ${url}`);
}

const cleanEnv = { ...process.env };
for (const key of ['http_proxy', 'https_proxy', 'HTTP_PROXY', 'HTTPS_PROXY', 'ALL_PROXY', 'all_proxy']) {
  cleanEnv[key] = '';
}

const externalServer = Boolean(process.env.E2E_BASE);
const server = externalServer
  ? null
  : spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort'], {
      cwd: root,
      stdio: ['ignore', 'pipe', 'pipe'],
      env: cleanEnv,
    });
if (server) {
  server.stdout.on('data', (d) => process.stdout.write(`[preview] ${d}`));
  server.stderr.on('data', (d) => process.stderr.write(`[preview] ${d}`));
}

async function centerRow(page, side, fieldId) {
  await page.evaluate(
    ({ side: panelSide, fieldId: id }) => {
      const scroller = document.querySelector(`[data-panel-scroll="${panelSide}"]`);
      const row = scroller?.querySelector(`[data-field-id="${id}"]`);
      if (!scroller || !row) return;
      const s = scroller.getBoundingClientRect();
      const r = row.getBoundingClientRect();
      scroller.scrollTop += (r.top - s.top) - (s.height - r.height) / 2;
      const board = document.querySelector('[data-board-viewport]');
      const anchor = row.querySelector('.anchor-handle');
      if (board && anchor) {
        const a = anchor.getBoundingClientRect();
        const margin = 60;
        if (a.right > window.innerWidth - margin) board.scrollLeft += a.right - (window.innerWidth - margin);
        else if (a.left < margin) board.scrollLeft -= margin - a.left;
      }
    },
    { side, fieldId },
  );
  await page.waitForTimeout(180);
}

async function alignment(page) {
  return page.evaluate(() => {
    const svg = document.querySelector('[data-testid="link-layer"]');
    const svgRect = svg.getBoundingClientRect();
    const paths = [...document.querySelectorAll('path.link-visible[data-mapping-id]')];
    let maxErr = 0;
    let checked = 0;
    const bad = [];
    for (const path of paths) {
      const nums = (path.getAttribute('d').match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
      if (nums.length < 8) continue;
      const x1 = nums[0];
      const y1 = nums[1];
      const x2 = nums[nums.length - 2];
      const y2 = nums[nums.length - 1];
      const sourceId = path.getAttribute('data-source-id');
      const targetId = path.getAttribute('data-target-id');
      const sourceAnchor = document.querySelector(`[data-anchor-key="source:${sourceId}"]`);
      const targetAnchor = document.querySelector(`[data-anchor-key="target:${targetId}"]`);
      if (!sourceAnchor || !targetAnchor) continue;
      const sr = sourceAnchor.getBoundingClientRect();
      const tr = targetAnchor.getBoundingClientRect();
      const ex1 = sr.left + sr.width / 2 - svgRect.left;
      const ey1 = sr.top + sr.height / 2 - svgRect.top;
      const ex2 = tr.left + tr.width / 2 - svgRect.left;
      const ey2 = tr.top + tr.height / 2 - svgRect.top;
      const e1 = Math.hypot(x1 - ex1, y1 - ey1);
      const e2 = Math.hypot(x2 - ex2, y2 - ey2);
      maxErr = Math.max(maxErr, e1, e2);
      checked += 1;
      if (e1 > 3 || e2 > 3) {
        bad.push({ mappingId: path.getAttribute('data-mapping-id'), e1: Number(e1.toFixed(2)), e2: Number(e2.toFixed(2)) });
      }
    }
    return { maxErr: Number(maxErr.toFixed(2)), checked, bad: bad.slice(0, 6) };
  });
}

async function dragAnchors(page, fromTestid, toTestid) {
  const from = await page.locator(`[data-testid="${fromTestid}"]`).boundingBox();
  const to = await page.locator(`[data-testid="${toTestid}"]`).boundingBox();
  if (!from || !to) throw new Error(`anchor box missing: ${fromTestid}=${JSON.stringify(from)} ${toTestid}=${JSON.stringify(to)}`);
  const x1 = from.x + from.width / 2;
  const y1 = from.y + from.height / 2;
  const x2 = to.x + to.width / 2;
  const y2 = to.y + to.height / 2;
  await page.mouse.move(x1, y1);
  await page.mouse.down();
  await page.mouse.move(x2, y2, { steps: 18 });
  await page.waitForTimeout(160);
  await page.mouse.up();
  await page.waitForTimeout(260);
}

let browser;
try {
  if (!CHROME) throw new Error('未找到可用 Chromium');
  await waitForServer(BASE);
  browser = await chromium.launch({
    executablePath: CHROME,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu', '--disable-dev-shm-usage', '--proxy-server=direct://'],
    env: cleanEnv,
  });
  const [viewportWidth, viewportHeight] = (process.env.E2E_VIEWPORT ?? '1440x900')
    .split('x')
    .map((value) => Number(value));
  const context = await browser.newContext({ viewport: { width: viewportWidth || 1440, height: viewportHeight || 900 } });
  const page = await context.newPage();
  const pageErrors = [];
  const httpErrors = [];
  page.on('pageerror', (error) => pageErrors.push(`pageerror: ${error.message}`));
  page.on('console', (message) => {
    if (message.type() === 'error' && !message.text().includes('favicon')) {
      pageErrors.push(`console.error: ${message.text()}`);
    }
  });
  page.on('response', (response) => {
    if (response.status() >= 400) httpErrors.push(`${response.status()} ${response.url()}`);
  });

  await page.goto(BASE, { waitUntil: 'domcontentloaded' });
  await page.waitForSelector('[data-testid="app"]', { timeout: 10000 });
  await page.waitForFunction(
    () => document.querySelectorAll('path.link-visible[data-mapping-id]').length === 58,
    null,
    { timeout: 10000 },
  );
  await page.waitForTimeout(300);

  // ---- 1. 初始规模与统计 ----
  const totalText = await page.textContent('[data-testid="stat-total"] .stat-value');
  const conflictText = await page.textContent('[data-testid="stat-conflict"] .stat-value');
  const fanoutText = await page.textContent('[data-testid="stat-fanout"] .stat-value');
  const hiddenText = await page.textContent('[data-testid="stat-hidden"] .stat-value');
  check('初始映射总数为 58', totalText?.trim() === '58', `total=${totalText?.trim()}`);
  check('预置转换冲突为 3', conflictText?.trim() === '3', `conflict=${conflictText?.trim()}`);
  check('预置多源目标为 1（tgt_ord_amt 双来源）', fanoutText?.trim() === '1', `fanout=${fanoutText?.trim()}`);
  check('初始筛选外保留为 0', hiddenText?.trim() === '0', `hidden=${hiddenText?.trim()}`);
  const sourceCount = await page.textContent('[data-testid="panel-count-source"] strong');
  const targetCount = await page.textContent('[data-testid="panel-count-target"] strong');
  check('左右字段分别为 56 / 59', sourceCount?.trim() === '56' && targetCount?.trim() === '59', `source=${sourceCount?.trim()} target=${targetCount?.trim()}`);
  check('冲突标记渲染 3 个', (await page.locator('[data-conflict-mapping]').count()) === 3);
  check('多源徽章显示 2 源', (await page.locator('[data-testid="fan-badge-tgt_ord_amt"]').textContent())?.includes('2 源'));

  // ---- 2. 横向滚动后锚点精度 ----
  const scrollInfo = await page.evaluate(() => {
    const board = document.querySelector('[data-board-viewport]');
    return { scrollWidth: board.scrollWidth, clientWidth: board.clientWidth, overflow: board.scrollWidth - board.clientWidth };
  });
  check('画布存在真实横向溢出（可横向滚动）', scrollInfo.overflow > 120, JSON.stringify(scrollInfo));

  const alignAtZero = await alignment(page);
  check('初始状态全部 58 条连线端点与锚点重合 (<3px)', alignAtZero.maxErr < 3 && alignAtZero.checked === 58, JSON.stringify(alignAtZero));

  await page.evaluate(() => {
    const board = document.querySelector('[data-board-viewport]');
    board.scrollLeft = board.scrollWidth;
  });
  await page.waitForTimeout(420);
  const hScrolled = await page.evaluate(() => document.querySelector('[data-board-viewport]').scrollLeft);
  const alignAfterH = await alignment(page);
  check('横向滚动到最右后锚点仍准确', hScrolled > 100 && alignAfterH.maxErr < 3, `scrollLeft=${hScrolled} ${JSON.stringify(alignAfterH)}`);

  await page.evaluate(() => document.querySelector('[data-board-viewport]').scrollTo({ left: 0 }));
  await page.waitForTimeout(200);
  await centerRow(page, 'source', 'src_user_age');
  const alignAfterVS = await alignment(page);
  check('左侧面板纵向滚动后锚点仍准确', alignAfterVS.maxErr < 3, JSON.stringify(alignAfterVS));

  await centerRow(page, 'target', 'tgt_prd_tag_text');
  const alignAfterVT = await alignment(page);
  check('右侧面板纵向滚动后锚点仍准确', alignAfterVT.maxErr < 3, JSON.stringify(alignAfterVT));
  await page.evaluate(() => {
    document.querySelector('[data-panel-scroll="source"]').scrollTop = 0;
    document.querySelector('[data-panel-scroll="target"]').scrollTop = 0;
  });
  await page.waitForTimeout(250);

  // ---- 3. 切换筛选：不可见映射保留并统计 ----
  await page.selectOption('[data-testid="filter-source-category"]', 'user');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-hidden"] .stat-value')?.textContent?.trim() === '48',
    null,
    { timeout: 8000 },
  );
  const filteredSourceCount = await page.textContent('[data-testid="panel-count-source"] strong');
  const filteredConflict = await page.textContent('[data-testid="stat-conflict"] .stat-value');
  check('来源筛选为用户域后仅显示 10 个来源字段', filteredSourceCount?.trim() === '10', `count=${filteredSourceCount?.trim()}`);
  check('筛选外保留映射统计为 48，总数仍 58', (await page.textContent('[data-testid="stat-total"] .stat-value'))?.trim() === '58');
  check('跨筛选冲突统计仍为 3', filteredConflict?.trim() === '3', `conflict=${filteredConflict?.trim()}`);

  await page.click('[data-testid="open-drawer"]');
  await page.waitForSelector('[data-testid="mapping-drawer"].is-open', { timeout: 5000 });
  const drawerHidden = await page.textContent('[data-testid="drawer-hidden-count"]');
  const drawerConflict = await page.textContent('[data-testid="drawer-conflict-count"]');
  const hiddenCardVisibility = await page.getAttribute('[data-testid="mapping-card-seed_map_010"]', 'data-visibility');
  const hiddenTagText = await page.textContent('[data-testid="visibility-seed_map_010"]');
  check('抽屉统计筛选外映射 48 条', drawerHidden?.trim() === '48', `hidden=${drawerHidden?.trim()}`);
  check('抽屉冲突列表仍为 3 条', drawerConflict?.trim() === '3', `conflict=${drawerConflict?.trim()}`);
  check('被隐藏的冲突映射仍在清单并标记“筛选外·已保留”', hiddenCardVisibility === 'hidden' && (hiddenTagText ?? '').includes('筛选外'), `${hiddenCardVisibility} / ${hiddenTagText?.trim()}`);
  await page.click('[data-testid="drawer-close"]');
  await page.waitForTimeout(300);

  await page.click('[data-testid="filter-reset"]');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-hidden"] .stat-value')?.textContent?.trim() === '0',
    null,
    { timeout: 5000 },
  );
  check('清除筛选后全部字段与连线恢复', (await page.locator('path.link-visible[data-mapping-id]').count()) === 58);

  // ---- 4. 拖拽建立普通映射 ----
  await centerRow(page, 'source', 'src_order_remark');
  await centerRow(page, 'target', 'tgt_ord_remark');
  await dragAnchors(page, 'anchor-source-src_order_remark', 'anchor-target-tgt_ord_remark');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-total"] .stat-value')?.textContent?.trim() === '59',
    null,
    { timeout: 8000 },
  );
  const successToast = await page.locator('[data-testid="toast-success"]').first().textContent().catch(() => '');
  check('拖拽文本->文本建立映射，总数 59 且成功提示', (await page.textContent('[data-testid="stat-total"] .stat-value'))?.trim() === '59' && successToast.includes('映射已建立'), successToast.trim().slice(0, 60));

  // ---- 5. 拖拽制造转换冲突 + 多源汇聚 ----
  await centerRow(page, 'source', 'src_user_age');
  await centerRow(page, 'target', 'tgt_usr_vip');
  await dragAnchors(page, 'anchor-source-src_user_age', 'anchor-target-tgt_usr_vip');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-conflict"] .stat-value')?.textContent?.trim() === '4',
    null,
    { timeout: 8000 },
  );
  const warnToast = await page.locator('[data-testid="toast-warn"]').first().textContent().catch(() => '');
  check('字符串年龄拖到整数会员等级：冲突数升到 4 并弹出冲突提示', (await page.textContent('[data-testid="stat-conflict"] .stat-value'))?.trim() === '4' && warnToast.includes('转换冲突'), warnToast.trim().slice(0, 80));
  check('目标 vip_level 变为多源，多源目标数升到 2', (await page.textContent('[data-testid="stat-fanout"] .stat-value'))?.trim() === '2');
  check('目标行出现 2 源徽章与冲突标记', (await page.locator('[data-testid="fan-badge-tgt_usr_vip"]').count()) === 1 && (await page.getAttribute('[data-testid="field-row-target-tgt_usr_vip"]', 'data-row-conflict')) === 'true');

  const alignAfterDrag = await alignment(page);
  check('新增两条映射后连线锚点仍准确', alignAfterDrag.maxErr < 3 && alignAfterDrag.checked >= 60, JSON.stringify(alignAfterDrag));

  // ---- 6. 单击进入连线模式 + 点击目标锚点完成 ----
  await centerRow(page, 'source', 'src_order_pay_time');
  await page.click('[data-testid="anchor-source-src_order_pay_time"]');
  await page.waitForSelector('[data-testid="armed-banner"]', { timeout: 5000 });
  check('单击来源锚点进入连线模式并显示提示条', await page.locator('[data-testid="armed-banner"]').isVisible());
  await centerRow(page, 'target', 'tgt_ord_etl_time');
  await page.click('[data-testid="anchor-target-tgt_ord_etl_time"]');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-total"] .stat-value')?.textContent?.trim() === '61',
    null,
    { timeout: 8000 },
  );
  check('点击目标锚点完成连线，总数 61', (await page.textContent('[data-testid="stat-total"] .stat-value'))?.trim() === '61');

  // ---- 7. 抽屉内选择转换规则解除冲突 + 多源策略 ----
  await page.click('[data-testid="open-drawer"]');
  await page.waitForSelector('[data-testid="mapping-drawer"].is-open', { timeout: 5000 });
  await page.selectOption('[data-testid="transform-select-seed_map_021"]', 'toNumber');
  await page.waitForFunction(
    () => document.querySelector('[data-testid="stat-conflict"] .stat-value')?.textContent?.trim() === '3',
    null,
    { timeout: 8000 },
  );
  const badgeClass = await page.getAttribute('[data-testid="mapping-badge-seed_map_021"]', 'class');
  check('为文本年龄映射选择 toNumber 后冲突解除（4->3）且徽章变 ok', (await page.textContent('[data-testid="stat-conflict"] .stat-value'))?.trim() === '3' && (badgeClass ?? '').includes('badge-ok'), badgeClass);
  await page.selectOption('[data-testid="merge-select-tgt_ord_amt"]', 'last');
  const mergeValue = await page.inputValue('[data-testid="merge-select-tgt_ord_amt"]');
  check('多源汇聚策略可切换为 last', mergeValue === 'last', `merge=${mergeValue}`);

  await page.click('[data-testid="drawer-tab-conflict"]');
  await page.waitForTimeout(200);
  const conflictCards = await page.locator('.mapping-card.level-warn, .mapping-card.level-error').count();
  check('冲突页签只列出剩余 3 条冲突卡片', conflictCards === 3, `cards=${conflictCards}`);
  await page.screenshot({ path: resolve(artifactDir, 'e2e-drawer-conflict.png') });
  await page.click('[data-testid="drawer-close"]');
  await page.waitForTimeout(300);

  // ---- 7b. 抽屉“定位”：关闭抽屉、滚动并闪烁对应来源行 ----
  await page.click('[data-testid="open-drawer"]');
  await page.waitForSelector('[data-testid="mapping-drawer"].is-open', { timeout: 5000 });
  await page.click('[data-testid="locate-seed_map_010"]');
  await page.waitForSelector('[data-testid="field-row-source-src_order_create_time"].is-flash', { timeout: 6000 });
  const drawerClosedAfterLocate = await page.locator('[data-testid="mapping-drawer"].is-open').count();
  check('抽屉定位关闭面板并闪烁目标字段行', drawerClosedAfterLocate === 0);
  await page.waitForTimeout(500);

  // ---- 8. 最终全景截图与控制台错误 ----
  await page.evaluate(() => {
    const board = document.querySelector('[data-board-viewport]');
    board.scrollTo({ left: 0, top: 0 });
    document.querySelector('[data-panel-scroll="source"]').scrollTop = 0;
    document.querySelector('[data-panel-scroll="target"]').scrollTop = 0;
  });
  await page.waitForTimeout(500);
  const finalAlign = await alignment(page);
  check('最终状态全部连线锚点准确', finalAlign.maxErr < 3, JSON.stringify(finalAlign));
  await page.screenshot({ path: resolve(artifactDir, 'e2e-matrix.png') });
  check('浏览器控制台 / 页面无错误', pageErrors.length === 0 && httpErrors.length === 0, [...pageErrors, ...httpErrors].slice(0, 4).join(' || '));

  const result = {
    total: checks.length,
    passed: checks.filter((c) => c.ok).length,
    failures,
    counts: {
      sources: 56,
      targets: 59,
      seedMappings: 58,
      finalMappings: 61,
      finalConflicts: 3,
    },
    alignment: { initial: alignAtZero, afterHorizontal: alignAfterH, afterVerticalSource: alignAfterVS, afterVerticalTarget: alignAfterVT, afterDrag: alignAfterDrag, final: finalAlign },
    pageErrors,
    httpErrors,
  };
  writeFileSync(resolve(artifactDir, 'e2e-result.json'), JSON.stringify(result, null, 2));
  console.log(`\nE2E 结果：${result.passed}/${result.total} 通过`);
} catch (error) {
  failures.push(`脚本异常: ${error.message}`);
  writeFileSync(
    resolve(artifactDir, 'e2e-result.json'),
    JSON.stringify({ total: checks.length, passed: checks.filter((c) => c.ok).length, failures, fatal: String(error) }, null, 2),
  );
  console.error('E2E 脚本异常:', error);
  process.exitCode = 1;
} finally {
  await browser?.close().catch(() => {});
  if (server) {
    server.kill('SIGTERM');
  }
}

if (failures.length > 0) {
  console.error(`\n${failures.length} 项失败：\n- ${failures.join('\n- ')}`);
  process.exit(1);
}
