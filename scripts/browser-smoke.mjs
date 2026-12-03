/**
 * 浏览器端冒烟（可选）：用 playwright-core 驱动真实 Lit 页面，
 * 跑通“样例完成操作 → 延迟在途取消 → 失败结算 → 恢复仅重试未完成”剧本，
 * 同时断言 DOM 与 window.__adapterLab.store 的状态不变量。
 *
 * 浏览器查找顺序：$CHROME_BIN → ~/.cache/ms-playwright 下的 Chromium。
 * 找不到浏览器时以退出码 0 跳过（便于在无浏览器环境的 CI 中运行）。
 *
 * 运行：npm run smoke:browser  （需先 npm run build && npm run preview）
 */
import { chromium } from 'playwright-core';
import { existsSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const BASE_URL = process.env.BASE_URL ?? 'http://127.0.0.1:4173';

function findChrome() {
  if (process.env.CHROME_BIN && existsSync(process.env.CHROME_BIN)) return process.env.CHROME_BIN;
  const roots = [
    path.join(os.homedir(), '.cache', 'ms-playwright'),
    '/home/hj/.cache/ms-playwright',
    '/root/.cache/ms-playwright',
  ];
  for (const root of roots) {
    if (!existsSync(root)) continue;
    let entries = [];
    try {
      entries = readdirSync(root);
    } catch {
      continue;
    }
    const chromes = entries
      .filter((name) => name.startsWith('chromium-') && !name.includes('headless'))
      .sort()
      .reverse();
    for (const dir of chromes) {
      for (const rel of [`${dir}/chrome-linux64/chrome`, `${dir}/chrome-linux/chrome`]) {
        const candidate = path.join(root, rel);
        if (existsSync(candidate)) return candidate;
      }
    }
    const shells = entries
      .filter((name) => name.startsWith('chromium_headless_shell-'))
      .sort()
      .reverse();
    for (const dir of shells) {
      const candidate = path.join(root, dir, 'chrome-linux', 'headless_shell');
      if (existsSync(candidate)) return candidate;
    }
  }
  return null;
}

const browserPath = findChrome();
if (!browserPath) {
  console.log('SKIP: 未找到可用的 Chromium（设置 CHROME_BIN 或安装 Playwright 浏览器后重试）');
  process.exit(0);
}

let step = 0;
const check = (condition, message) => {
  if (!condition) throw new Error(`断言失败：${message}`);
  console.log(`  ✓ ${message}`);
};

const browser = await chromium.launch({
  executablePath: browserPath,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--disable-gpu'],
});
const page = await browser.newPage({ viewport: { width: 1440, height: 1100 } });

const pageErrors = [];
page.on('pageerror', (error) => pageErrors.push(`pageerror: ${error.message}`));
page.on('console', (message) => {
  if (message.type() === 'error') pageErrors.push(`console.error: ${message.text()}`);
});

try {
  console.log(`浏览器冒烟：${BASE_URL}（${browserPath}）`);
  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForSelector('mode-switcher .mode-card[data-mode="sample"][aria-pressed="true"]', {
    timeout: 10_000,
  });
  await page.waitForFunction(
    () => window.__adapterLab?.store?.snapshot?.regions?.tasks?.status === 'ready',
    null,
    { timeout: 10_000 },
  );
  console.log(`[${++step}] 首屏渲染完成`);

  await page.evaluate(() => {
    window.__reloadProbe = { n: 1, at: Date.now() };
  });

  check((await page.locator('task-board task-item').count()) === 5, '首屏渲染 5 条固定任务');
  check((await page.locator('activity-panel .activity-row').count()) === 4, '活动流渲染 4 条记录');
  check(
    (await page.locator('mode-switcher .mode-card').count()) === 3,
    '模式切换器提供 3 个模式卡片',
  );
  await page.screenshot({ path: '/tmp/smoke-01-sample.png', fullPage: true });

  // 把 delay 调到 300ms，放大在途窗口同时缩短冒烟耗时。
  await page.locator('#delay-range').fill('300');
  await page.waitForFunction(() => window.__adapterLab.store.snapshot.delayMs === 300);

  // 在 sample 下先完成一个任务 —— 它是“已完成操作”，恢复时绝不能重提。
  const firstItem = page.locator('task-board task-item').first();
  const completedTitle = (await firstItem.locator('.task-title').textContent())?.trim() ?? '';
  await firstItem.locator('.check').click();
  await page.waitForFunction(
    () => window.__adapterLab.store.snapshot.ops[0]?.status === 'succeeded',
    null,
    { timeout: 5000 },
  );
  const completedKey = await page.evaluate(() => window.__adapterLab.store.snapshot.ops[0].id);
  console.log(`[${++step}] sample 下完成操作：${completedTitle}（key=${completedKey}）`);

  // 切到 delay，等待区域按延迟重新加载。
  await page.locator(".mode-card[data-mode='delay']").click();
  await page.waitForFunction(() => window.__adapterLab.store.snapshot.mode === 'delay');
  await page.waitForFunction(
    () => window.__adapterLab.store.snapshot.regions.tasks.status === 'ready',
    null,
    { timeout: 5000 },
  );
  check(
    (await page.locator(".mode-card[data-mode='delay']").getAttribute('aria-pressed')) === 'true',
    'delay 卡片为选中态',
  );
  await page.screenshot({ path: '/tmp/smoke-02-delay.png', fullPage: true });

  // delay 在途时提交创建，随即切到 fail。
  await page.locator('.composer-input').fill('浏览器冒烟·延迟取消任务');
  await page.locator('task-composer .btn-primary').click();
  await page.waitForFunction(
    () => window.__adapterLab.store.snapshot.ops[0]?.status === 'pending',
    null,
    { timeout: 3000 },
  );
  await page.locator(".mode-card[data-mode='fail']").click();
  await page.waitForFunction(
    () => {
      const op = window.__adapterLab.store.snapshot.ops.find((o) =>
        o.label.includes('浏览器冒烟·延迟取消任务'),
      );
      return op && op.status === 'canceled';
    },
    null,
    { timeout: 5000 },
  );
  console.log(`[${++step}] delay 在途创建已被切换取消并结算`);

  check(
    (await page.evaluate(() => window.__reloadProbe?.n)) === 1,
    '切换模式后 JS 探针仍在（未发生整页刷新）',
  );
  check(
    (await page.locator(".mode-card[data-mode='fail']").getAttribute('aria-pressed')) === 'true',
    'fail 卡片为选中态',
  );
  await page.waitForFunction(
    () =>
      ['tasks', 'activity'].every(
        (region) => window.__adapterLab.store.snapshot.regions[region].status === 'error',
      ),
    null,
    { timeout: 5000 },
  );
  await page.screenshot({ path: '/tmp/smoke-03-fail.png', fullPage: true });

  // fail 下提交写操作：失败、回滚、台账记录错误码。
  await page.locator('.composer-input').fill('浏览器冒烟·失败任务');
  await page.locator('task-composer .btn-primary').click();
  await page.waitForFunction(
    () =>
      window.__adapterLab.store.snapshot.ops.find((o) =>
        o.label.includes('浏览器冒烟·失败任务'),
      )?.status === 'failed',
    null,
    { timeout: 5000 },
  );
  const failedRow = page.locator('operation-ledger .op-row').filter({
    hasText: '浏览器冒烟·失败任务',
  });
  check((await failedRow.textContent())?.includes('ADAPTER_FAILURE') ?? false, '台账失败记录包含错误码');
  check(
    (await page.locator('task-board task-item .task-title').filter({ hasText: '浏览器冒烟·失败任务' }).count()) === 0,
    '失败任务的乐观行已回滚',
  );

  // 区域定点重试：仍在 fail 时再次失败并新增日志。
  const errorCallsBefore = await page.evaluate(
    () =>
      window.__adapterLab.store.snapshot.calls.filter(
        (call) => call.method === 'tasks.list' && call.status === 'error',
      ).length,
  );
  await page.locator('task-board .inline-region-error button').click();
  await page.waitForTimeout(500);
  const errorCallsAfter = await page.evaluate(
    () =>
      window.__adapterLab.store.snapshot.calls.filter(
        (call) => call.method === 'tasks.list' && call.status === 'error',
      ).length,
  );
  check(errorCallsAfter > errorCallsBefore, '区域重试产生新的失败调用（定点重试）');

  // 恢复：切回 sample，Store 自动仅重试未完成操作。
  await page.locator(".mode-card[data-mode='sample']").click();
  await page.waitForFunction(
    () => window.__adapterLab.store.snapshot.ops.every((op) => op.status === 'succeeded'),
    null,
    { timeout: 8000 },
  );
  await page.waitForFunction(
    () =>
      ['tasks', 'activity'].every(
        (region) => window.__adapterLab.store.snapshot.regions[region].status === 'ready',
      ),
    null,
    { timeout: 5000 },
  );
  console.log(`[${++step}] 切回 sample，自动恢复完成`);
  await page.screenshot({ path: '/tmp/smoke-04-recovered.png', fullPage: true });

  const snap = await page.evaluate(() => window.__adapterLab.store.snapshot);
  check(snap.ops.length === 3, `台账完整保留 3 条操作（实际 ${snap.ops.length}）`);
  check(snap.ops.every((op) => op.status === 'succeeded'), '恢复后台账全部为已完成');
  const completedOp = snap.ops.find((op) => op.id === completedKey);
  check(completedOp?.attempts === 1, '此前已完成操作尝试次数仍为 1（未重复提交）');
  const completedKeyCalls = snap.calls.filter((call) => call.idempotencyKey === completedKey);
  check(
    completedKeyCalls.length === 1 && completedKeyCalls[0].status === 'ok',
    '已完成操作的幂等键仅有一次成功调用',
  );
  check(snap.regions.tasks.data.length === 7, `任务区域共 7 条（实际 ${snap.regions.tasks.data.length}）`);
  const titles = snap.regions.tasks.data.map((task) => task.title);
  check(
    titles.includes('浏览器冒烟·延迟取消任务') && titles.includes('浏览器冒烟·失败任务'),
    '两个受影响的创建操作均已恢复落地',
  );
  check(
    snap.regions.tasks.data.every((task) => !task.id.startsWith('tmp-')),
    '无残留临时任务 id',
  );
  check(snap.calls.some((call) => call.status === 'aborted'), '调用日志包含 aborted 记录');
  check(
    snap.calls.some((call) => call.status === 'error' && call.mode === 'fail'),
    '调用日志包含 fail 模式 error 记录',
  );
  check(snap.calls.some((call) => call.mode === 'delay'), '调用日志包含 delay 模式记录');

  const ledgerBadges = await page.locator('operation-ledger .op-row .badge').allTextContents();
  check(
    !ledgerBadges.some((text) => text.includes('失败') || text.includes('取消')),
    '台账 DOM 中无失败/取消徽章',
  );
  check((await page.locator('call-log-panel .log-row').count()) > 10, '调用日志面板渲染多条记录');
  check((await page.evaluate(() => window.__reloadProbe?.n)) === 1, '全程无整页刷新');

  if (pageErrors.length > 0) {
    throw new Error(`浏览器控制台错误：\n${pageErrors.join('\n')}`);
  }
  console.log('\n浏览器冒烟全部通过 ✅');
} catch (error) {
  await page.screenshot({ path: '/tmp/smoke-error.png', fullPage: true }).catch(() => {});
  console.error('\n浏览器冒烟失败 ❌');
  console.error(error instanceof Error ? error.stack ?? error.message : error);
  if (pageErrors.length) console.error('页面错误：\n' + pageErrors.join('\n'));
  await browser.close();
  process.exit(1);
}

await browser.close();
