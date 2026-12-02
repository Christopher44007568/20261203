// 端到端冒烟：真实 Chromium 验证虚拟渲染、键盘导航、过滤迁移与播报。
// 运行：npm run build && npm run preview & 然后 node scripts/browser-smoke.mjs
import { existsSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright';

const BASE_URL = process.env.SMOKE_URL ?? 'http://127.0.0.1:4173/';
const failures = [];

function check(name, condition, extra = '') {
  const ok = Boolean(condition);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${extra ? `  | ${extra}` : ''}`);
  if (!ok) failures.push(name);
}

function findHeadlessShell() {
  const roots = [
    join(homedir(), '.cache/ms-playwright'),
    '/home/hj/.codex-relay-home-e4cvgqb2/.cache/ms-playwright',
  ];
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

const shellPath = findHeadlessShell();
console.log(`使用浏览器: ${shellPath ?? 'Playwright 默认 Chromium'}`);

const browser = await chromium.launch({
  headless: true,
  executablePath: shellPath,
  args: ['--no-sandbox', '--no-proxy-server', '--disable-dev-shm-usage'],
});

const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const pageErrors = [];
const consoleErrors = [];
page.on('pageerror', (error) => pageErrors.push(error.message));
page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text());
});

try {
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('#archive-row-vol-0001', { timeout: 10_000 });
  await page.waitForTimeout(300);

  // ---- 初始渲染与十万数据规模 ----
  const headerChip = await page.locator('.header-chip-total').textContent();
  check('头部显示 100,920 节点', headerChip.includes('100,920'), headerChip.trim());

  const rowCountAttr = await page.getAttribute('[role="treegrid"]', 'aria-rowcount');
  check('aria-rowcount 为 5180（初始展开视图 5179 行 + 表头）', rowCountAttr === '5180', `aria-rowcount=${rowCountAttr}`);

  let domRows = await page.locator('[id^="archive-row-"]').count();
  check('首屏仅挂载少量数据行（虚拟渲染）', domRows <= 50, `domRows=${domRows}`);

  const footerText = await page.locator('.grid-footer').textContent();
  check('底部虚拟窗口指标可见', footerText.includes('虚拟窗口') && footerText.includes('实际挂载行元素'), footerText.replace(/\s+/g, ' ').trim().slice(0, 160));

  // ---- 滚动到初始视图底部 ----
  await page.evaluate(() => {
    const viewport = document.querySelector('.tg-viewport');
    viewport.scrollTop = viewport.scrollHeight;
  });
  await page.waitForFunction(() => document.querySelector('#archive-row-case-0120-042') !== null, null, { timeout: 5_000 });
  await page.waitForTimeout(150);
  domRows = await page.locator('[id^="archive-row-"]').count();
  check('滚动到底部仍只挂载少量行', domRows <= 50, `domRows=${domRows}`);
  const lastBox = await page.locator('#archive-row-case-0120-042').boundingBox();
  check('末行滚动后位于可视区域', lastBox && lastBox.y > 45 && lastBox.y < 900, JSON.stringify(lastBox));

  await page.evaluate(() => {
    const viewport = document.querySelector('.tg-viewport');
    viewport.scrollTop = 0;
  });
  await page.waitForFunction(() => {
    const viewportRect = document.querySelector('.tg-viewport')?.getBoundingClientRect();
    const box = document.querySelector('#archive-row-vol-0001')?.getBoundingClientRect();
    if (!viewportRect || !box) return false;
    const relativeTop = box.top - viewportRect.top;
    return relativeTop >= 44 && relativeTop < 90;
  }, null, { timeout: 5_000 });

  // ---- 键盘导航：移动 / 展开 / 进入 / 折叠 / 选择 ----
  await page.locator('#archive-row-vol-0001').click();
  await page.waitForTimeout(80);
  let activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('点击后 DOM 焦点落在行上', activeId === 'archive-row-vol-0001', activeId);

  await page.keyboard.press('ArrowDown');
  await page.waitForTimeout(80);
  activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('ArrowDown 移动到首个案卷', activeId === 'archive-row-case-0001-001', activeId);
  const caseExpanded = await page.getAttribute('#archive-row-case-0001-001', 'aria-expanded');
  check('首个案卷默认展开（aria-expanded=true）', caseExpanded === 'true', `value=${caseExpanded}`);

  await page.keyboard.press('ArrowRight');
  await page.waitForTimeout(80);
  activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('ArrowRight 从案卷进入首个文件', activeId === 'archive-row-doc-0001-001-001', activeId);

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(80);
  activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('ArrowLeft 从文件回到父案卷', activeId === 'archive-row-case-0001-001', activeId);

  await page.keyboard.press('ArrowLeft');
  await page.waitForTimeout(120);
  const collapsedAttr = await page.getAttribute('#archive-row-case-0001-001', 'aria-expanded');
  check('再次 ArrowLeft 折叠案卷', collapsedAttr === 'false', `value=${collapsedAttr}`);
  const docMounted = await page.locator('#archive-row-doc-0001-001-001').count();
  check('折叠后子文件行卸载', docMounted === 0, `count=${docMounted}`);

  await page.keyboard.press('Enter');
  await page.waitForTimeout(80);
  const selectedAttr = await page.getAttribute('#archive-row-case-0001-001', 'aria-selected');
  check('Enter 选择当前行（aria-selected=true）', selectedAttr === 'true', `value=${selectedAttr}`);
  const detailTitle = await page.locator('.detail-title').textContent();
  check('详情面板同步显示选中案卷', detailTitle.includes('龙井茶采制技艺传承'), detailTitle.trim().slice(0, 80));

  // ---- 重置后制造“焦点文件被过滤隐藏”场景 ----
  await page.getByRole('button', { name: '重置视图' }).click();
  await page.waitForFunction(() => document.querySelector('#archive-row-doc-0001-001-005') !== null, null, { timeout: 5_000 });
  await page.locator('#archive-row-doc-0001-001-005').click();
  await page.waitForTimeout(80);
  activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('预置焦点在 doc-0001-001-005', activeId === 'archive-row-doc-0001-001-005', activeId);

  // ---- 过滤“龙井”：焦点文件隐藏，迁移到可见祖先案卷 ----
  await page.locator('.search-input').click();
  await page.locator('.search-input').fill('龙井');
  await page.waitForFunction(
    () => (document.querySelector('.status-bar')?.textContent ?? '').includes('焦点已移动到最近的可见'),
    null,
    { timeout: 5_000 },
  );
  await page.waitForTimeout(120);
  const statusText1 = (await page.locator('.status-bar').textContent())?.replace(/\s+/g, ' ').trim() ?? '';
  check(
    '播报：焦点迁移到最近可见祖先（案卷）',
    statusText1.includes('可见案卷祖先') && statusText1.includes('龙井茶采制技艺传承、保护与标准化建设案卷'),
    statusText1.slice(0, 220),
  );
  check('状态条呈现迁移警示样式', await page.locator('.status-bar.is-migration').count() === 1);
  const tabStop = await page.getAttribute('#archive-row-case-0001-001', 'tabindex');
  check('迁移目标行成为唯一 roving tabStop（tabindex=0）', tabStop === '0', `tabindex=${tabStop}`);
  const activeIsSearch = await page.evaluate(() => document.activeElement?.classList.contains('search-input') ?? false);
  check('输入关键字时 DOM 焦点保持在搜索框（不抢夺）', activeIsSearch);
  domRows = await page.locator('[id^="archive-row-"]').count();
  check('“龙井”过滤结果为 6 行且全部挂载', domRows === 6, `domRows=${domRows}`);
  const hitCount = await page.locator('mark.tg-hit').count();
  check('命中关键字以 <mark> 高亮', hitCount >= 4, `marks=${hitCount}`);
  const liveMode = await page.getAttribute('.status-bar', 'aria-live');
  check('播报区域 aria-live=polite', liveMode === 'polite', `aria-live=${liveMode}`);

  // ---- 切换到不相交路径：回退首个可见行并播报 ----
  await page.locator('.search-input').fill('京杭大运河');
  await page.waitForFunction(
    () => (document.querySelector('.status-bar')?.textContent ?? '').includes('首个可见结果'),
    null,
    { timeout: 5_000 },
  );
  const statusText2 = (await page.locator('.status-bar').textContent())?.replace(/\s+/g, ' ').trim() ?? '';
  check('播报：无可见祖先时回退首个结果', statusText2.includes('祖先路径均未保留') && statusText2.includes('京杭大运河'), statusText2.slice(0, 220));
  const vol2Tab = await page.getAttribute('#archive-row-vol-0002', 'tabindex');
  check('首个结果 vol-0002 成为 tabStop', vol2Tab === '0', `tabindex=${vol2Tab}`);
  domRows = await page.locator('[id^="archive-row-"]').count();
  // 完整词“京杭大运河”命中：特色卷宗 + 案卷 + 第 1 个文件（其余 2 个文件仅含“大运河/漕运”）
  check('“京杭大运河”结果为 3 行（路径完整）', domRows === 3, `domRows=${domRows}`);

  // ---- 无结果 ----
  await page.locator('.search-input').fill('zzzz无匹配xyz');
  await page.waitForFunction(
    () => (document.querySelector('.status-bar')?.textContent ?? '').includes('没有可见的档案节点'),
    null,
    { timeout: 5_000 },
  );
  check('无结果显示空态', await page.locator('.tg-empty').count() === 1);
  check('无结果时 treegrid 行计数为 0 数据行', await page.locator('[id^="archive-row-"]').count() === 0);

  // ---- Esc 清除筛选恢复 ----
  await page.locator('.search-input').press('Escape');
  await page.waitForFunction(() => document.querySelector('#archive-row-vol-0001') !== null, null, { timeout: 5_000 });
  await page.waitForTimeout(200);
  const restoredCount = await page.getAttribute('[role="treegrid"]', 'aria-rowcount');
  check('Esc 清除筛选后恢复 5180 行计数', restoredCount === '5180', `aria-rowcount=${restoredCount}`);

  // ---- 十万节点全部展开的极限虚拟滚动 ----
  await page.getByRole('button', { name: '展开全部' }).click();
  await page.waitForFunction(
    () => document.querySelector('[role="treegrid"]')?.getAttribute('aria-rowcount') === '100921',
    null,
    { timeout: 10_000 },
  );
  await page.waitForTimeout(200);
  domRows = await page.locator('[id^="archive-row-"]').count();
  check('展开全部 100,920 节点后 DOM 行仍极少', domRows <= 60, `domRows=${domRows}`);
  await page.evaluate(() => {
    const viewport = document.querySelector('.tg-viewport');
    viewport.scrollTop = viewport.scrollHeight;
  });
  await page.waitForFunction(() => document.querySelector('#archive-row-doc-0120-042-019') !== null, null, { timeout: 8_000 });
  await page.waitForTimeout(150);
  domRows = await page.locator('[id^="archive-row-"]').count();
  check('十万节点滚到底部仍只挂载可视行', domRows <= 60, `domRows=${domRows}`);
  const finalBox = await page.locator('#archive-row-doc-0120-042-019').boundingBox();
  check('十万节点末文件真实渲染且在视口内', finalBox && finalBox.y > 45 && finalBox.y < 900, JSON.stringify(finalBox));

  // ---- 网格内键盘在过滤/恢复后仍可用 ----
  await page.getByRole('button', { name: '重置视图' }).click();
  await page.waitForSelector('#archive-row-vol-0001', { timeout: 5_000 });
  await page.locator('#archive-row-vol-0001').click();
  await page.keyboard.press('End');
  await page.waitForTimeout(150);
  activeId = await page.evaluate(() => document.activeElement?.id ?? '');
  check('End 键移动到最后一行 case-0120-042', activeId === 'archive-row-case-0120-042', activeId);

  check('无未捕获页面错误', pageErrors.length === 0, pageErrors.join(' || ').slice(0, 400));
  const realConsoleErrors = consoleErrors.filter((text) => !text.includes('favicon'));
  check('无 console error', realConsoleErrors.length === 0, realConsoleErrors.join(' || ').slice(0, 400));
} catch (error) {
  failures.push(`脚本异常: ${error instanceof Error ? error.message : String(error)}`);
  console.error(error);
} finally {
  await browser.close();
}

console.log(`\n${failures.length === 0 ? 'ALL SMOKE CHECKS PASSED' : `${failures.length} CHECK(S) FAILED`}`);
if (failures.length > 0) {
  for (const name of failures) console.error(` - ${name}`);
  process.exit(1);
}
