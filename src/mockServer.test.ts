import { describe, expect, it } from 'vitest';
import { INITIAL_TASKS } from './data';
import { MockTaskServer, NetworkError } from './mockServer';
import type { MutationRequest, SimulationConfig, TaskDraft } from './types';

const fastConfig: SimulationConfig = {
  latencyMs: 0,
  failNext: false,
  autoConcurrent: false,
};

const createRequest = (
  idempotencyKey: string,
  draft: TaskDraft,
): MutationRequest => ({
  idempotencyKey,
  actor: '你',
  kind: 'create',
  taskId: `temp-${idempotencyKey}`,
  draft,
});

const draft: TaskDraft = {
  title: '幂等创建测试',
  assignee: '你',
  status: 'todo',
  priority: 'medium',
  dueDate: '2026-12-20',
};

describe('MockTaskServer idempotency', () => {
  it('replays the same create result without adding a duplicate', async () => {
    const server = new MockTaskServer();
    const request = createRequest('create:test-1', draft);

    const first = await server.mutate(request, fastConfig);
    const replay = await server.mutate(request, fastConfig);
    const tasks = await server.listTasks();

    expect(first.idempotentReplay).toBe(false);
    expect(replay.idempotentReplay).toBe(true);
    expect(replay.task?.id).toBe(first.task?.id);
    expect(tasks).toHaveLength(INITIAL_TASKS.length + 1);
  });

  it('recovers a committed create after a lost response', async () => {
    const server = new MockTaskServer();
    const request = createRequest('create:test-2', draft);

    await expect(
      server.mutate(request, { ...fastConfig, failNext: true }),
    ).rejects.toBeInstanceOf(NetworkError);

    const afterFailure = await server.listTasks();
    expect(afterFailure).toHaveLength(INITIAL_TASKS.length + 1);

    const retry = await server.mutate(request, fastConfig);
    const afterRetry = await server.listTasks();

    expect(retry.idempotentReplay).toBe(true);
    expect(afterRetry).toHaveLength(INITIAL_TASKS.length + 1);
  });

  it('does not duplicate a delete when the request is replayed', async () => {
    const server = new MockTaskServer();
    const target = INITIAL_TASKS[0];
    const request: MutationRequest = {
      idempotencyKey: 'delete:test-1',
      actor: '你',
      kind: 'delete',
      taskId: target.id,
    };

    await server.mutate(request, fastConfig);
    const replay = await server.mutate(request, fastConfig);
    const tasks = await server.listTasks();

    expect(replay.idempotentReplay).toBe(true);
    expect(tasks.some((task) => task.id === target.id)).toBe(false);
  });
});

describe('MockTaskServer concurrent edits', () => {
  it('increments only the remote field version on the target task', () => {
    const server = new MockTaskServer();
    const target = server.getTaskSnapshot(INITIAL_TASKS[0].id);
    const untouched = server.getTaskSnapshot(INITIAL_TASKS[1].id);
    expect(target).toBeDefined();

    const edit = server.simulateColleagueEdit(target!.id, ['status']);
    const after = server.getTaskSnapshot(target!.id);
    const untouchedAfter = server.getTaskSnapshot(untouched!.id);

    expect(edit?.field).toBe('status');
    expect(after?.version).toBe(target!.version + 1);
    expect(after?.fieldVersions.status).toBe(
      target!.fieldVersions.status + 1,
    );
    expect(after?.fieldVersions.title).toBe(target!.fieldVersions.title);
    expect(untouchedAfter).toEqual(untouched);
  });
});
