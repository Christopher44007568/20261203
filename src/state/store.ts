import { AdapterManager } from '../adapter/adapter-manager.js';
import { CallLog } from '../adapter/call-log.js';
import {
  AdapterError,
  errorMessage,
  isAbortError,
  MODE_LABEL,
  type AdapterMode,
  type ActivityEvent,
  type Task,
} from '../adapter/types.js';
import {
  createInitialState,
  type AppState,
  type NoticeTone,
  type OpRecord,
  type OpPayload,
  type RegionId,
  type RegionState,
} from './state-types.js';

const NOTICE_TTL_MS = 8000;

function nextMacrotask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

/**
 * 应用唯一状态源：持有适配器管理器与调用日志；维护两个数据区域的独立
 * 加载状态（纪元守卫防止旧响应覆盖新状态）；维护写操作台账、乐观更新与
 * 回滚；实现“切换中止在途 → 保留页面状态 → 仅重试未完成操作”的策略。
 */
export class TaskStore {
  private state: AppState = createInitialState(1200);
  private readonly listeners = new Set<() => void>();
  private readonly callLog: CallLog;
  private readonly manager: AdapterManager;

  private readonly epochs: Record<RegionId, number> = { tasks: 0, activity: 0 };
  private readonly rollbacks = new Map<string, () => void>();
  private noticeSeq = 0;
  private opSeq = 0;
  private recoveryToken = 0;

  constructor() {
    this.callLog = new CallLog();
    this.manager = new AdapterManager(this.callLog);
    this.state = createInitialState(this.manager.delayMs);
    this.callLog.subscribe((records) => {
      this.state = { ...this.state, calls: records };
      this.emit();
    });
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  get snapshot(): AppState {
    return this.state;
  }

  get adapterManager(): AdapterManager {
    return this.manager;
  }

  get callLogInstance(): CallLog {
    return this.callLog;
  }

  private emit(): void {
    for (const listener of this.listeners) listener();
  }

  private update(patch: Partial<AppState>): void {
    this.state = { ...this.state, ...patch };
    this.emit();
  }

  private patchRegion<K extends RegionId>(
    key: K,
    patch: Partial<RegionState<Task | ActivityEvent>>,
  ): void {
    const region = { ...this.state.regions[key], ...patch };
    this.update({
      regions: { ...this.state.regions, [key]: region } as AppState['regions'],
    });
  }

  private patchOp(opId: string, patch: Partial<OpRecord>): void {
    this.update({
      ops: this.state.ops.map((op) => (op.id === opId ? { ...op, ...patch } : op)),
    });
  }

  pushNotice(tone: NoticeTone, text: string, ttlMs: number = NOTICE_TTL_MS): number {
    const id = (this.noticeSeq += 1);
    this.update({
      notices: [{ id, tone, text, createdAt: Date.now() }, ...this.state.notices].slice(0, 4),
    });
    if (ttlMs > 0) setTimeout(() => this.dismissNotice(id), ttlMs);
    return id;
  }

  dismissNotice(id: number): void {
    this.update({ notices: this.state.notices.filter((notice) => notice.id !== id) });
  }

  clearCalls(): void {
    this.callLog.clear();
  }

  /** 首次进入页面：并发加载两个数据区域。 */
  bootstrap(): void {
    void this.loadRegion('tasks');
    void this.loadRegion('activity');
  }

  setDelayMs(delayMs: number): void {
    this.manager.setDelayMs(delayMs);
    this.update({ delayMs: this.manager.delayMs });
  }

  /** 切换适配器模式：不刷新页面，组件实例与本地输入/筛选状态自然保留。 */
  async setMode(mode: AdapterMode): Promise<void> {
    if (mode === this.state.mode) return;
    const previousMode = this.state.mode;
    const pendingCount = this.state.ops.filter((op) => op.status === 'pending').length;

    this.manager.switchMode(mode);
    this.update({ mode, switchedAt: Date.now() });

    if (mode === 'fail') {
      this.pushNotice(
        'warn',
        `已切换到「失败响应」：${pendingCount} 个在途请求被取消并回滚乐观更新；此后的读写都会收到模拟失败。`,
      );
    } else if (previousMode === 'fail') {
      this.pushNotice('info', `已切换到「${MODE_LABEL[mode]}」：正在重新加载数据区域，并仅重试未完成的操作…`);
    } else {
      this.pushNotice('info', `已切换到「${MODE_LABEL[mode]}」：页面状态保持不变，数据区域按新模式重新加载。`);
    }

    // 先等待新代际的区域加载落定，再恢复写操作，
    // 避免列表响应覆盖乐观插入/调和结果（区域与写操作并发的一致性）。
    await Promise.all([this.loadRegion('tasks'), this.loadRegion('activity')]);

    // 等待被中止的旧代际写操作完成取消结算（回滚 + 台账置为 canceled）。
    await nextMacrotask();

    if (mode !== 'fail') {
      await this.recoverUnfinished();
    }
  }

  /** 加载指定区域；纪元守卫保证切换后的旧响应不会覆盖新状态。 */
  async loadRegion(region: RegionId): Promise<void> {
    const epoch = (this.epochs[region] += 1);
    this.patchRegion(region, { status: 'loading', error: undefined });

    try {
      if (region === 'tasks') {
        const data = await this.manager.adapter.listTasks(this.manager.signal);
        if (epoch !== this.epochs[region]) return;
        this.patchRegion('tasks', {
          status: 'ready',
          data: this.reconcileTaskList(data),
          error: undefined,
          loadedAt: Date.now(),
          mode: this.state.mode,
        });
      } else {
        const data = await this.manager.adapter.listActivity(this.manager.signal);
        if (epoch !== this.epochs[region]) return;
        this.patchRegion('activity', {
          status: 'ready',
          data,
          error: undefined,
          loadedAt: Date.now(),
          mode: this.state.mode,
        });
      }
    } catch (error) {
      if (epoch !== this.epochs[region]) return;
      if (isAbortError(error)) {
        this.patchRegion(region, { status: 'idle' });
        return;
      }
      this.patchRegion(region, {
        status: 'error',
        error: errorMessage(error),
        loadedAt: Date.now(),
        mode: this.state.mode,
      });
    }
  }

  /** 仅重试当前处于 error 的区域（区域级定点重试）。 */
  retryErrorRegions(): void {
    for (const region of ['tasks', 'activity'] as RegionId[]) {
      if (this.state.regions[region].status === 'error') void this.loadRegion(region);
    }
  }

  retryRegion(region: RegionId): void {
    void this.loadRegion(region);
  }

  /**
   * 列表响应与本地乐观状态合并：服务端数据为权威顺序与值；
   * 仅保留仍在进行的 create 临时行，防止刷新响应覆盖尚未调和的乐观插入。
   */
  private reconcileTaskList(serverTasks: Task[]): Task[] {
    const current = this.state.regions.tasks.data;
    const serverIds = new Set(serverTasks.map((task) => task.id));
    const pendingTempIds = new Set(
      this.state.ops
        .filter((op) => op.status === 'pending' && op.payload.kind === 'create')
        .map((op) => `tmp-${op.id}`),
    );
    const localOnlyTemp = current.filter(
      (task) => !serverIds.has(task.id) && pendingTempIds.has(task.id),
    );
    return localOnlyTemp.length === 0 ? serverTasks : [...serverTasks, ...localOnlyTemp];
  }

  // ---- 写操作：台账 + 乐观更新 + 幂等重试 ----

  submitCreate(title: string): void {
    const trimmed = title.trim();
    if (!trimmed) return;
    const op = this.createOp({
      type: 'create',
      label: `新建任务「${trimmed}」`,
      payload: { kind: 'create', title: trimmed },
    });
    void this.executeOp(op.id);
  }

  submitToggle(task: Task): void {
    const nextDone = !task.done;
    const op = this.createOp({
      type: 'toggle',
      targetId: task.id,
      label: `${nextDone ? '完成' : '重新打开'}「${task.title}」`,
      payload: { kind: 'toggle', id: task.id, done: nextDone },
    });
    void this.executeOp(op.id);
  }

  submitRename(task: Task, title: string): void {
    const trimmed = title.trim();
    if (!trimmed || trimmed === task.title) return;
    const op = this.createOp({
      type: 'rename',
      targetId: task.id,
      label: `重命名为「${trimmed}」`,
      payload: { kind: 'rename', id: task.id, title: trimmed },
    });
    void this.executeOp(op.id);
  }

  submitDelete(task: Task): void {
    const op = this.createOp({
      type: 'delete',
      targetId: task.id,
      label: `删除「${task.title}」`,
      payload: { kind: 'delete', id: task.id },
    });
    void this.executeOp(op.id);
  }

  retryOp(opId: string): void {
    const op = this.state.ops.find((item) => item.id === opId);
    if (!op || op.status === 'pending' || op.status === 'succeeded') return;
    void this.executeOp(opId);
  }

  /** 恢复：只重放 failed 与 canceled 的操作；succeeded 永不重提。 */
  async recoverUnfinished(): Promise<number> {
    const unfinished = this.state.ops.filter(
      (op) => op.status === 'failed' || op.status === 'canceled',
    );
    if (unfinished.length === 0) {
      if (this.state.recovery) this.update({ recovery: null });
      return 0;
    }

    const token = (this.recoveryToken += 1);
    const ids = unfinished.map((op) => op.id);
    this.update({ recovery: { running: true, at: Date.now(), count: ids.length } });

    await Promise.all(ids.map((id) => this.executeOp(id)));

    if (token !== this.recoveryToken) return ids.length;
    const stillOpen = this.state.ops.filter(
      (op) => ids.includes(op.id) && op.status !== 'succeeded',
    );
    this.update({ recovery: null });

    if (stillOpen.length === 0) {
      this.pushNotice(
        'success',
        `恢复完成：${ids.length} 个未完成操作已重试成功；台账中已完成的操作未再次提交。`,
      );
    } else {
      this.pushNotice(
        'error',
        `恢复结束：${ids.length - stillOpen.length} 个操作成功，${stillOpen.length} 个仍未完成，可在台账中单独重试。`,
      );
    }
    return ids.length;
  }

  retryAllUnfinished(): void {
    void this.recoverUnfinished();
  }

  private createOp(input: {
    type: OpRecord['type'];
    targetId?: string;
    label: string;
    payload: OpPayload;
  }): OpRecord {
    const now = Date.now();
    const op: OpRecord = {
      id: `op-${(this.opSeq += 1)}-${now.toString(36)}`,
      type: input.type,
      targetId: input.targetId,
      label: input.label,
      status: 'pending',
      attempts: 0,
      createdAt: now,
      updatedAt: now,
      payload: input.payload,
    };
    this.update({ ops: [op, ...this.state.ops].slice(0, 50) });
    return op;
  }

  private async executeOp(opId: string): Promise<void> {
    const op = this.state.ops.find((item) => item.id === opId);
    if (!op) return;
    this.patchOp(opId, {
      status: 'pending',
      attempts: op.attempts + 1,
      error: undefined,
      updatedAt: Date.now(),
    });

    const rollback = this.applyOptimistic(op);
    this.rollbacks.set(opId, rollback);

    try {
      await this.dispatchOp(op);
      this.rollbacks.delete(opId);
      this.patchOp(opId, { status: 'succeeded', error: undefined, updatedAt: Date.now() });
    } catch (error) {
      this.rollbacks.get(opId)?.();
      this.rollbacks.delete(opId);
      const current = this.state.ops.find((item) => item.id === opId);
      if (isAbortError(error)) {
        if (current && current.status === 'pending') {
          this.patchOp(opId, {
            status: 'canceled',
            error: '模式切换取消了在途请求（请求已中止），乐观更新已回滚',
            updatedAt: Date.now(),
          });
        }
      } else if (current && current.status === 'pending') {
        this.patchOp(opId, {
          status: 'failed',
          error:
            error instanceof AdapterError
              ? `[${error.code}] ${error.message}`
              : errorMessage(error),
          updatedAt: Date.now(),
        });
      }
    }
  }

  /** 按台账载荷调用适配器；幂等键统一使用 op.id，重试保持不变。 */
  private async dispatchOp(op: OpRecord): Promise<void> {
    const adapter = this.manager.adapter;
    const signal = this.manager.signal;
    switch (op.payload.kind) {
      case 'create': {
        const created = await adapter.createTask({ title: op.payload.title }, op.id, signal);
        this.replaceTempTask(op.id, created);
        break;
      }
      case 'toggle': {
        const updated = await adapter.updateTask(op.payload.id, { done: op.payload.done }, op.id, signal);
        this.upsertTask(updated);
        break;
      }
      case 'rename': {
        const updated = await adapter.updateTask(op.payload.id, { title: op.payload.title }, op.id, signal);
        this.upsertTask(updated);
        break;
      }
      case 'delete': {
        await adapter.deleteTask(op.payload.id, op.id, signal);
        this.removeTask(op.payload.id);
        break;
      }
    }
  }

  /**
   * 乐观应用；返回的回滚函数使用“逆操作”（恢复原值/原位），
   * 因此多个并发操作的回滚不会互相覆盖。
   */
  private applyOptimistic(op: OpRecord): () => void {
    const tasks = this.state.regions.tasks.data;
    const payload = op.payload;
    switch (payload.kind) {
      case 'create': {
        const temp: Task = {
          id: `tmp-${op.id}`,
          title: payload.title,
          done: false,
          createdAt: Date.now(),
          updatedAt: Date.now(),
        };
        this.setTasks([temp, ...tasks]);
        return () => this.removeTask(temp.id);
      }
      case 'toggle': {
        const targetId = payload.id;
        const nextDone = payload.done;
        const original = tasks.find((task) => task.id === targetId);
        const originalDone = original?.done;
        this.setTasks(
          tasks.map((task) =>
            task.id === targetId ? { ...task, done: nextDone } : task,
          ),
        );
        return () => {
          if (originalDone !== undefined) this.patchTask(targetId, { done: originalDone });
        };
      }
      case 'rename': {
        const targetId = payload.id;
        const nextTitle = payload.title;
        const original = tasks.find((task) => task.id === targetId);
        const originalTitle = original?.title;
        this.setTasks(
          tasks.map((task) =>
            task.id === targetId ? { ...task, title: nextTitle } : task,
          ),
        );
        return () => {
          if (originalTitle !== undefined) this.patchTask(targetId, { title: originalTitle });
        };
      }
      case 'delete': {
        const targetId = payload.id;
        const index = tasks.findIndex((task) => task.id === targetId);
        const removed = index >= 0 ? tasks[index] : undefined;
        this.setTasks(tasks.filter((task) => task.id !== targetId));
        return () => {
          if (!removed) return;
          if (this.state.regions.tasks.data.some((task) => task.id === removed.id)) return;
          const current = this.state.regions.tasks.data;
          const insertAt = Math.min(index, current.length);
          const next = [...current];
          next.splice(insertAt, 0, removed);
          this.setTasks(next);
        };
      }
    }
  }

  private setTasks(tasks: Task[]): void {
    this.patchRegion('tasks', { data: tasks });
  }

  private patchTask(id: string, patch: Partial<Task>): void {
    this.setTasks(
      this.state.regions.tasks.data.map((task) => (task.id === id ? { ...task, ...patch } : task)),
    );
  }

  private upsertTask(task: Task): void {
    const tasks = this.state.regions.tasks.data;
    const exists = tasks.some((item) => item.id === task.id);
    this.setTasks(exists ? tasks.map((item) => (item.id === task.id ? task : item)) : [task, ...tasks]);
  }

  private removeTask(id: string): void {
    this.setTasks(this.state.regions.tasks.data.filter((task) => task.id !== id));
  }

  /** 创建成功后把临时任务 id 替换为适配器返回的真实 id。 */
  private replaceTempTask(opId: string, created: Task): void {
    const tempId = `tmp-${opId}`;
    const tasks = this.state.regions.tasks.data;
    if (!tasks.some((task) => task.id === tempId || task.id === created.id)) {
      this.setTasks([created, ...tasks]);
      return;
    }
    this.setTasks(
      tasks.map((task) =>
        task.id === tempId || task.id === created.id ? created : task,
      ),
    );
  }
}

/** 全局单例：所有 Lit 组件共享同一份状态。 */
export const appStore = new TaskStore();
