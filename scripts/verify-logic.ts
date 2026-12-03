/**
 * 逻辑层自检（不依赖浏览器）：
 * 用真实 TaskStore + LocalDataAdapter 跑通需求剧本，断言：
 * 1. sample 启动加载固定样例；
 * 2. delay 在途操作可被模式切换中止并明确结算为 canceled + 回滚；
 * 3. fail 模式写操作失败、回滚、台账记录错误；区域可定点重试；
 * 4. 恢复到可用模式后仅重试 failed/canceled 操作（同一幂等键），
 *    已完成操作不重复提交；适配器幂等缓存阻止重复落地；
 * 5. 切换全程台账与页面数据状态保留（无“刷新”语义）。
 *
 * 运行：npm run verify:logic
 */
import assert from 'node:assert/strict';
import { TaskStore } from '../src/state/store.js';
import type { OpRecord } from '../src/state/state-types.js';

let passed = 0;
const failures: string[] = [];

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function waitFor(predicate: () => boolean, timeoutMs = 5000): Promise<void> {
  const startedAt = Date.now();
  while (!predicate()) {
    if (Date.now() - startedAt > timeoutMs) throw new Error('waitFor 条件超时');
    await sleep(15);
  }
}

async function waitForOp(store: TaskStore, predicate: (op: OpRecord) => boolean): Promise<OpRecord> {
  await waitFor(() => store.snapshot.ops.some(predicate));
  return store.snapshot.ops.find(predicate) as OpRecord;
}

async function test(name: string, fn: () => Promise<void>): Promise<void> {
  try {
    await fn();
    passed += 1;
    console.log(`  ✓ ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`  ✗ ${name}`);
    console.error(error instanceof Error ? error.stack ?? error.message : error);
  }
}

function opById(store: TaskStore, id: string): OpRecord {
  const op = store.snapshot.ops.find((item) => item.id === id);
  assert.ok(op, `台账中应存在操作 ${id}`);
  return op as OpRecord;
}

async function main(): Promise<void> {
  console.log('本地适配器切换 · 逻辑不变量自检\n');

  await test('sample 模式启动：两个区域加载固定样例', async () => {
    const store = new TaskStore();
    store.bootstrap();
    await waitFor(
      () =>
        store.snapshot.regions.tasks.status === 'ready' &&
        store.snapshot.regions.activity.status === 'ready',
    );
    assert.equal(store.snapshot.regions.tasks.data.length, 5);
    assert.equal(store.snapshot.regions.activity.data.length, 4);
    assert.ok(store.snapshot.calls.every((call) => call.mode === 'sample' && call.status === 'ok'));
  });

  await test('完整剧本：在途取消 → 失败结算 → 恢复仅重试未完成项', async () => {
    const store = new TaskStore();
    store.bootstrap();
    await waitFor(
      () =>
        store.snapshot.regions.tasks.status === 'ready' &&
        store.snapshot.regions.activity.status === 'ready',
    );

    // 0) 先在 sample 下完成一个 toggle —— 这是“已完成操作”，恢复时不得重提。
    const t1002 = store.snapshot.regions.tasks.data.find((task) => task.id === 't-1002');
    assert.ok(t1002);
    assert.equal(t1002?.done, false);
    store.submitToggle(t1002 as (typeof t1002 & { id: string }));
    const completedOp = await waitForOp(
      store,
      (op) => op.type === 'toggle' && op.status === 'succeeded',
    );
    const completedKey = completedOp.id;
    assert.equal(
      store.snapshot.calls.filter((call) => call.idempotencyKey === completedKey).length,
      1,
    );

    // 1) 进入 delay（缩短延迟以便稳定制造在途窗口）。
    store.setDelayMs(250);
    await store.setMode('delay');
    await waitFor(
      () =>
        store.snapshot.regions.tasks.status === 'ready' &&
        store.snapshot.regions.activity.status === 'ready',
    );

    // 2) delay 在途时发起创建，立即切到 fail：在途操作必须被明确取消并回滚。
    store.submitCreate('延迟中创建的任务');
    await waitFor(() => store.snapshot.ops[0]?.status === 'pending');
    await sleep(60);
    await store.setMode('fail');

    const canceledOp = await waitForOp(
      store,
      (op) => op.label.includes('延迟中创建的任务') && op.status === 'canceled',
    );
    assert.ok(canceledOp.error?.includes('取消'));
    assert.equal(
      store.snapshot.regions.tasks.data.some((task) => task.title === '延迟中创建的任务'),
      false,
      '取消后乐观插入的临时行必须回滚',
    );
    assert.ok(
      store.snapshot.calls.some((call) => call.method === 'task.create' && call.status === 'aborted'),
      '调用日志应记录 aborted',
    );
    assert.equal(store.snapshot.mode, 'fail');

    // 两个数据区域在 fail 模式下进入错误态。
    await waitFor(
      () =>
        store.snapshot.regions.tasks.status === 'error' &&
        store.snapshot.regions.activity.status === 'error',
    );

    // 3) fail 模式下的写操作失败、回滚、入台账。
    const t1001 = store.snapshot.regions.tasks.data.find((task) => task.id === 't-1001');
    assert.ok(t1001);
    const t1001OriginalDone = Boolean(t1001?.done);
    store.submitCreate('失败模式任务A');
    store.submitToggle(t1001 as (typeof t1001 & { id: string }));
    const failedCreate = await waitForOp(
      store,
      (op) => op.label.includes('失败模式任务A') && op.status === 'failed',
    );
    const failedToggle = await waitForOp(
      store,
      (op) => op.type === 'toggle' && op.status === 'failed' && op.id !== completedKey,
    );
    assert.ok(failedCreate.error?.includes('ADAPTER_FAILURE'));
    assert.equal(
      store.snapshot.regions.tasks.data.some((task) => task.title === '失败模式任务A'),
      false,
      '失败后乐观创建必须回滚',
    );
    const t1001AfterFailure = store.snapshot.regions.tasks.data.find((task) => task.id === 't-1001');
    assert.equal(t1001AfterFailure?.done, t1001OriginalDone, '失败后 toggle 乐观状态必须回滚');

    // 区域定点重试：仍在 fail 时只会再次失败，不影响其他区域/操作。
    const errorListCallsBefore = store.snapshot.calls.filter(
      (call) => call.method === 'tasks.list' && call.status === 'error',
    ).length;
    store.retryRegion('tasks');
    await sleep(450);
    assert.equal(store.snapshot.regions.tasks.status, 'error');
    assert.ok(
      store.snapshot.calls.filter((call) => call.method === 'tasks.list' && call.status === 'error')
        .length > errorListCallsBefore,
      '区域重试应产生新的调用记录',
    );

    // 4) 恢复：切回 sample。setMode 内部自动恢复 failed/canceled 操作。
    await store.setMode('sample');
    await waitFor(() =>
      store.snapshot.ops.every((op) => op.status === 'succeeded'),
    );
    await waitFor(
      () =>
        store.snapshot.regions.tasks.status === 'ready' &&
        store.snapshot.regions.activity.status === 'ready',
    );

    // 4a) 三个未完成操作（1 取消 + 2 失败）全部按原幂等键重试成功。
    for (const id of [canceledOp.id, failedCreate.id, failedToggle.id]) {
      const op = opById(store, id);
      assert.equal(op.status, 'succeeded', `操作 ${id} 恢复后应为 succeeded`);
      assert.ok(op.attempts >= 2, `操作 ${id} 应至少尝试 2 次`);
    }

    // 4b) 已完成操作保持 succeeded 且只提交过一次（无新增调用）。
    const completedAfter = opById(store, completedKey);
    assert.equal(completedAfter.status, 'succeeded');
    assert.equal(completedAfter.attempts, 1, '已完成操作不得被恢复流程重放');
    const completedCalls = store.snapshot.calls.filter((call) => call.idempotencyKey === completedKey);
    assert.equal(completedCalls.length, 1);
    assert.equal(completedCalls[0]?.status, 'ok');
    assert.equal(completedCalls[0]?.replayed, undefined);

    // 4c) 每个被重试的键最终恰好有一条 ok 调用（失败/取消记录仍保留在日志中）。
    for (const id of [canceledOp.id, failedCreate.id, failedToggle.id]) {
      const okCalls = store.snapshot.calls.filter(
        (call) => call.idempotencyKey === id && call.status === 'ok' && !call.replayed,
      );
      assert.equal(okCalls.length, 1, `幂等键 ${id} 应恰好成功提交一次`);
    }

    // 4d) 数据一致：5 条样例 + 2 条恢复创建 = 7；临时 id 已替换为真实 id。
    assert.equal(store.snapshot.regions.tasks.data.length, 7);
    assert.ok(
      store.snapshot.regions.tasks.data.some(
        (task) => task.title === '延迟中创建的任务' && !task.id.startsWith('tmp-'),
      ),
    );
    assert.ok(
      store.snapshot.regions.tasks.data.some((task) => task.title === '失败模式任务A'),
    );

    // 4e) 台账在切换中完整保留（4 条操作），证明切换不是整页重置。
    assert.equal(store.snapshot.ops.length, 4);

    // 4f) 适配器幂等缓存：用同一键再次调用直接回放，不新增数据。
    const adapter = store.adapterManager.adapter;
    const cached = await adapter.createTask(
      { title: '重复提交应被去重' },
      canceledOp.id,
      store.adapterManager.signal,
    );
    assert.equal(cached.title, '延迟中创建的任务', '同幂等键应返回首次提交结果');
    assert.equal(store.snapshot.regions.tasks.data.length, 7, '幂等回放不得增加任务');
    await waitFor(() =>
      store.snapshot.calls.some((call) => call.idempotencyKey === canceledOp.id && call.replayed),
    );

    // 4g) 没有未完成操作时，手动恢复是空操作。
    const retried = await store.recoverUnfinished();
    assert.equal(retried, 0);
  });

  console.log(`\n结果：${passed} 组通过，${failures.length} 组失败。`);
  if (failures.length > 0) {
    console.error(`失败用例：${failures.join('; ')}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
