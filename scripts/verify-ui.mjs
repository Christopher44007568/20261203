import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
const browserErrors = [];

page.on('console', (message) => {
  if (message.type() === 'error') browserErrors.push(message.text());
});
page.on('pageerror', (error) => browserErrors.push(error.message));

await page.goto('http://127.0.0.1:5173/', { waitUntil: 'networkidle' });
await page.getByRole('button', { name: /准备一次冲突/ }).click();

const modal = page.getByRole('dialog');
const titleInput = modal.getByPlaceholder('例如：确认灰度发布名单');
const optimisticTitle = '对齐 Q4 发布里程碑 · 本地修改';
await titleInput.fill(optimisticTitle);
await modal.getByRole('button', { name: /保存更改/ }).click();

assert.equal(
  await page.getByRole('button', { name: optimisticTitle }).count(),
  1,
  '编辑结果应立即乐观展示',
);

await page.waitForTimeout(3200);
assert.match(
  await page.locator('.conflict-banner').innerText(),
  /并发字段冲突/,
  '延迟失败后应出现并发冲突提示',
);
await page.screenshot({
  path: '/tmp/optimistic-conflict.png',
  fullPage: true,
});

await page.getByRole('button', { name: /查看并处理/ }).click();
assert.equal(
  await page.getByRole('dialog').getByText('检测到并发字段冲突').count(),
  1,
  '冲突详情弹窗应可打开',
);
await page.getByRole('button', { name: '采用同事版本' }).click();
assert.equal(await page.locator('.conflict-banner').count(), 0);

const controls = page.locator('.control-panel');
await controls.locator('input[type="range"]').fill('600');

const failureToggle = controls
  .locator('.toggle-row')
  .filter({ hasText: '下一次写入延迟失败' });
await failureToggle.click();
await page.getByRole('button', { name: '新建任务' }).click();
const createInput = page
  .getByRole('dialog')
  .getByPlaceholder('例如：确认灰度发布名单');
await createInput.fill('幂等重试演示任务');
await page
  .getByRole('dialog')
  .getByRole('button', { name: /创建任务/ })
  .click();

await page.waitForTimeout(900);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  0,
  '新增失败后应移除对应临时项目',
);
const createFailureToast = page
  .locator('.toast')
  .filter({ hasText: '新增延迟失败' });
assert.equal(await createFailureToast.count(), 1);
await createFailureToast.getByRole('button', { name: '重试' }).click();
await page.waitForTimeout(900);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  1,
  '幂等重试不应生成重复项目',
);

const createdRow = page
  .locator('.task-row')
  .filter({ hasText: '幂等重试演示任务' });
await controls.locator('input[type="range"]').fill('2500');
await createdRow.getByRole('button', { name: /删除 幂等重试演示任务/ }).click();
const deletePendingToast = page
  .locator('.toast')
  .filter({ hasText: '正在删除' });
assert.equal(await deletePendingToast.count(), 1);
await deletePendingToast.getByRole('button', { name: '取消删除' }).click();
await page.waitForTimeout(500);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  1,
  '用户取消删除后应恢复对应项目',
);

await controls.locator('input[type="range"]').fill('600');
await controls
  .locator('.toggle-row')
  .filter({ hasText: '请求期间同事并发编辑' })
  .click();
await failureToggle.click();
await page
  .locator('.task-title-button')
  .filter({ hasText: '幂等重试演示任务' })
  .click();
const editInput = page
  .getByRole('dialog')
  .getByPlaceholder('例如：确认灰度发布名单');
await editInput.fill('幂等重试演示任务 · 编辑失败');
await page
  .getByRole('dialog')
  .getByRole('button', { name: /保存更改/ })
  .click();
await page.waitForTimeout(900);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  1,
  '编辑失败应精准回滚原字段',
);

await failureToggle.click();
await createdRow
  .getByRole('button', { name: /删除 幂等重试演示任务/ })
  .click();
await page.waitForTimeout(900);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  1,
  '删除失败应恢复被删除项目',
);
const deleteFailureToast = page
  .locator('.toast')
  .filter({ hasText: '删除延迟失败' });
await deleteFailureToast.getByRole('button', { name: '重试' }).click();
await page.waitForTimeout(900);
assert.equal(
  await page.locator('.task-row').filter({ hasText: '幂等重试演示任务' }).count(),
  0,
  '删除重试应只删除一次',
);

await controls.locator('input[type="range"]').fill('2500');
const firstTaskTitle = await page.locator('.task-title-button').first().innerText();
await page.locator('.task-title-button').first().click();
const cancelEditInput = page
  .getByRole('dialog')
  .getByPlaceholder('例如：确认灰度发布名单');
await cancelEditInput.fill(`${firstTaskTitle} · 将被取消`);
await page
  .getByRole('dialog')
  .getByRole('button', { name: /保存更改/ })
  .click();
await page
  .locator('.task-row.is-pending')
  .getByRole('button', { name: '取消同步' })
  .click();
await page.waitForTimeout(500);
assert.equal(
  await page.locator('.task-title-button').first().innerText(),
  firstTaskTitle,
  '取消编辑请求后应恢复该任务原字段',
);

assert.deepEqual(browserErrors, [], '页面不应出现运行时报错');
console.log('UI verification passed');
await browser.close();
