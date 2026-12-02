const PW_CORE_PATH =
  process.env.PW_CORE_PATH || '/home/hj/pwtest/node_modules/playwright-core/index.mjs';
const { chromium } = await import(PW_CORE_PATH);

const BASE = process.env.BASE_URL || 'http://127.0.0.1:5199/';
const CHROME =
  process.env.CHROME_PATH ||
  '/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';

let failures = 0;
function check(name, condition, extra = '') {
  if (condition) {
    console.log(`PASS  ${name}${extra ? `  (${extra})` : ''}`);
  } else {
    failures += 1;
    console.error(`FAIL  ${name}${extra ? `  (${extra})` : ''}`);
  }
}

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

const consoleErrors = [];
page.on('console', (msg) => {
  if (msg.type() === 'error') consoleErrors.push(msg.text().slice(0, 300));
});
page.on('pageerror', (err) => consoleErrors.push(`pageerror: ${err.message}`));

const num = async (selector) =>
  Number((await page.locator(selector).innerText()).replace(/[,\s]/g, ''));
const activeItemId = () =>
  page.evaluate(() => document.activeElement?.getAttribute?.('data-item-id') ?? null);

try {
  await page.goto(BASE, { waitUntil: 'networkidle' });
  await page.waitForSelector('[data-testid="check-item"]', { timeout: 15000 });

  const totalHeight = await page
    .locator('[data-testid="virtual-spacer"]')
    .getAttribute('data-total-height');
  check('总高度 = 10 分组头*46 + 100000 行*56', totalHeight === '5600460', totalHeight);

  const mountedRows = await page.locator('[data-testid="check-item"]').count();
  check('虚拟渲染只挂载少量行', mountedRows > 8 && mountedRows < 80, `mounted=${mountedRows}`);
  check('初始计数为 0', (await num('[data-testid="selected-count"]')) === 0);
  check('状态栏显示十万项', (await page.locator('[data-testid="status-bar"]').innerText()).includes('100,000'));

  // 焦点落在分组复选框上时，ArrowDown 也应进入该组首项的逐项导航
  await page.locator('[data-testid="group-check"][data-group-id="group-1"]').focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-item-id') === 'chk-000001',
    null,
    { timeout: 5000 },
  );
  check('分组控件 ArrowDown 带入首项键盘导航', (await activeItemId()) === 'chk-000001');

  // 键盘逐项移动 + 勾选
  const firstRow = page.locator('[data-testid="check-item"]').first();
  await firstRow.focus();
  await page.keyboard.press('ArrowDown');
  await page.waitForFunction(() => document.activeElement?.getAttribute('data-item-id') === 'chk-000002');
  check('ArrowDown 移动到 chk-000002 且焦点跟随', (await activeItemId()) === 'chk-000002');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('aria-checked') === 'true',
  );
  check('Space 勾选当前行，计数 +1', (await num('[data-testid="selected-count"]')) === 1);

  // 连续下移 120 项（跨越虚拟窗口），焦点与光标保持
  for (let i = 0; i < 120; i += 1) await page.keyboard.press('ArrowDown');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-item-id') === 'chk-000123',
    null,
    { timeout: 10000 },
  );
  check('连续 120 次下移后焦点在 chk-000123', (await activeItemId()) === 'chk-000123');
  const tabZero = await page
    .locator('[data-testid="check-item"][tabindex="0"]')
    .count();
  check('任意时刻只有一个 item 行 tabindex=0', tabZero === 1, `count=${tabZero}`);

  // End 跳到末尾并勾选；再滚回顶部验证回收后选择保持
  await page.keyboard.press('End');
  await page.waitForFunction(
    () => document.activeElement?.getAttribute('data-item-id') === 'chk-100000',
    null,
    { timeout: 10000 },
  );
  await page.keyboard.press('Space');
  await page.waitForFunction(() => {
    const el = document.querySelector('[data-testid="selected-count"]');
    return el && el.textContent?.replace(/[,\s]/g, '') === '2';
  });
  await page.evaluate(() => document.querySelector('[data-testid="virtual-viewport"]').scrollTo({ top: 0 }));
  await page.waitForTimeout(300);
  const firstChecked = await page
    .locator('[data-testid="check-item"][data-item-id="chk-000003"]')
    .getAttribute('aria-checked');
  check('滚动回收后 chk-000003 仍为选中', firstChecked === 'true', firstChecked);
  const lastChecked = await page.evaluate(async () => {
    const vp = document.querySelector('[data-testid="virtual-viewport"]');
    vp.scrollTo({ top: vp.scrollHeight });
    await new Promise((r) => setTimeout(r, 250));
    return document
      .querySelector('[data-testid="check-item"][data-item-id="chk-100000"]')
      ?.getAttribute('aria-checked');
  });
  check('滚到底部 chk-100000 仍为选中', lastChecked === 'true', String(lastChecked));
  await page.evaluate(() => document.querySelector('[data-testid="virtual-viewport"]').scrollTo({ top: 0 }));

  // 清空，进入筛选批量 + 清空筛选计数一致
  await page.click('[data-testid="clear-selection"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="selected-count"]')?.textContent?.includes('0'),
  );

  await page.click('[data-testid="filter-failed"]');
  await page.waitForSelector('[data-testid="check-item"][data-status="failed"]');
  const failedCount = await num('[data-testid="filter-failed"] .filter-chip-count');
  const batchLabel = await page.locator('[data-testid="batch-select"]').innerText();
  check('批量按钮目标数 = 异常筛选数', batchLabel.includes(failedCount.toLocaleString('en-US')), `${batchLabel} vs ${failedCount}`);
  await page.click('[data-testid="batch-select"]');
  await page.waitForFunction(
    (n) => document.querySelector('[data-testid="selected-count"]')?.textContent?.replace(/[,\s]/g, '') === String(n),
    failedCount,
  );
  check('筛选异常批量后计数 = 异常总数', (await num('[data-testid="selected-count"]')) === failedCount);
  const inView = await page.locator('[data-testid="selected-in-view"]').innerText();
  check('当前列表选择进度为 N/N', inView.includes(`${failedCount.toLocaleString('en-US')} / ${failedCount.toLocaleString('en-US')}`), inView);

  await page.click('[data-testid="filter-all"]');
  await page.waitForSelector('[data-testid="check-item"]');
  const afterClear = await num('[data-testid="selected-count"]');
  check('清空筛选后选择计数一致', afterClear === failedCount, `${afterClear} vs ${failedCount}`);

  // 已选集合只含 failed：当前挂载窗口内非 failed 行必须未选中
  const leaked = await page.evaluate(() =>
    [...document.querySelectorAll('[data-testid="check-item"]')]
      .filter((el) => el.getAttribute('data-status') !== 'failed')
      .some((el) => el.getAttribute('aria-checked') === 'true'),
  );
  check('清空筛选后可见的非异常项未被批量波及', !leaked);

  // 再叠加通过、待检批量，最终等于 100000
  await page.click('[data-testid="filter-passed"]');
  const passedCount = await num('[data-testid="filter-passed"] .filter-chip-count');
  await page.click('[data-testid="batch-select"]');
  await page.click('[data-testid="filter-pending"]');
  const pendingCount = await num('[data-testid="filter-pending"] .filter-chip-count');
  await page.click('[data-testid="batch-select"]');
  await page.click('[data-testid="filter-all"]');
  await page.waitForTimeout(200);
  const finalCount = await num('[data-testid="selected-count"]');
  check(
    '三种状态分别批量后总计 100000 且计数一致',
    finalCount === 100000 && failedCount + passedCount + pendingCount === 100000,
    `failed=${failedCount} passed=${passedCount} pending=${pendingCount} total=${finalCount}`,
  );

  // 折叠分组：批量只作用于展开列表
  await page.click('[data-testid="clear-selection"]');
  await page.click('[data-testid="group-collapse"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="group-collapse"]')?.getAttribute('aria-expanded') === 'false',
  );
  const pwrRows = await page.locator('[data-testid="check-item"][data-group-code="PWR"]').count();
  check('折叠第一组后其行不在窗口模型中', pwrRows === 0, `pwrMounted=${pwrRows}`);
  const statusText = await page.locator('[data-testid="status-bar"]').innerText();
  check('状态栏当前列表为 90,000', statusText.includes('90,000'), statusText.replace(/\s+/g, ' ').slice(0, 120));
  await page.click('[data-testid="batch-select"]');
  check('折叠状态批量计数 = 90,000', (await num('[data-testid="selected-count"]')) === 90_000);
  await page.click('[data-testid="group-collapse"]');
  await page.waitForFunction(() =>
    document.querySelector('[data-testid="group-collapse"]')?.getAttribute('aria-expanded') === 'true',
  );
  await page.click('[data-testid="batch-select"]');
  check('展开后再次批量补齐为 100,000', (await num('[data-testid="selected-count"]')) === 100_000);

  // 分组复选框三态（显式操作第一组，避免虚拟窗口中其它分组干扰）
  await page.click('[data-testid="clear-selection"]');
  await page.evaluate(() => document.querySelector('[data-testid="virtual-viewport"]').scrollTo({ top: 0 }));
  await page.waitForTimeout(200);
  await page.locator('[data-testid="group-check"][data-group-id="group-1"]').click();
  check('分组复选框一键选满本组 10000', (await num('[data-testid="selected-count"]')) === 10_000);
  const groupAria = await page
    .locator('[data-testid="group-check"][data-group-id="group-1"]')
    .getAttribute('aria-checked');
  check('全选后分组复选框 aria-checked=true', groupAria === 'true', groupAria);
  await page.locator('[data-testid="check-item"][data-item-id="chk-000001"]').click();
  await page.waitForTimeout(100);
  const mixedAria = await page
    .locator('[data-testid="group-check"][data-group-id="group-1"]')
    .getAttribute('aria-checked');
  check('取消一项后分组复选框为 mixed', mixedAria === 'mixed', mixedAria);

  await page.screenshot({ path: '/home/hj/userfeedback2/uid5-0016/verify/final.png', fullPage: false });
  check('浏览器控制台无错误', consoleErrors.length === 0, consoleErrors.slice(0, 3).join(' | '));
} catch (error) {
  failures += 1;
  console.error('SCRIPT ERROR', error);
  await page.screenshot({ path: '/home/hj/userfeedback2/uid5-0016/verify/error.png' }).catch(() => {});
} finally {
  await browser.close();
}

console.log(failures === 0 ? '\nALL BROWSER CHECKS PASSED' : `\n${failures} CHECK(S) FAILED`);
process.exit(failures === 0 ? 0 : 1);
