import { useRef, useState } from 'react';
import {
  CONCURRENT_EDITOR,
  CURRENT_USER,
  INITIAL_ACTIVITY,
  INITIAL_TASKS,
} from './data';
import {
  MockTaskServer,
  NetworkError,
  RequestCancelledError,
  mockServer,
} from './mockServer';
import type {
  ActivityItem,
  ConflictGroup,
  FieldConflict,
  MutationKind,
  Operation,
  SimulationConfig,
  Task,
  TaskDraft,
  TaskField,
  TaskView,
  Toast,
} from './types';
import { changedFields, createId, taskToDraft } from './utils';

interface OperationPayload {
  kind: MutationKind;
  taskId: string;
  draft?: TaskDraft;
  base?: Task;
  index?: number;
}

const cloneTask = (task: Task): Task => ({
  ...task,
  fieldVersions: { ...task.fieldVersions },
});

const EMPTY_VERSIONS = {
  title: 0,
  assignee: 0,
  status: 0,
  priority: 0,
  dueDate: 0,
};

const optimisticTask = (
  draft: TaskDraft,
  id: string,
  operationId: string,
  kind: MutationKind,
): TaskView => ({
  ...draft,
  id,
  version: 0,
  fieldVersions: { ...EMPTY_VERSIONS },
  updatedAt: Date.now(),
  updatedBy: CURRENT_USER,
  pendingOperationId: operationId,
  pendingKind: kind,
  isOptimisticCreate: kind === 'create',
});

const updateTaskView = (
  task: Task,
  operationId: string,
  kind: MutationKind,
): TaskView => ({
  ...task,
  pendingOperationId: operationId,
  pendingKind: kind,
});

export function useOptimisticBoard(server: MockTaskServer = mockServer) {
  const [tasks, setTasks] = useState<TaskView[]>(() =>
    INITIAL_TASKS.map(cloneTask),
  );
  const [operations, setOperations] = useState<Operation[]>([]);
  const [conflicts, setConflicts] = useState<ConflictGroup[]>([]);
  const [activity, setActivity] = useState<ActivityItem[]>(INITIAL_ACTIVITY);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [config, setConfig] = useState<SimulationConfig>({
    latencyMs: 1800,
    failNext: false,
    autoConcurrent: true,
  });

  const tasksRef = useRef(tasks);
  const operationsRef = useRef(operations);
  const payloadsRef = useRef(new Map<string, OperationPayload>());
  const controllersRef = useRef(new Map<string, AbortController>());

  const replaceTasks = (updater: (current: TaskView[]) => TaskView[]) => {
    const next = updater(tasksRef.current);
    tasksRef.current = next;
    setTasks(next);
  };

  const addActivity = (
    actor: string,
    action: string,
    target: string,
    tone: ActivityItem['tone'] = 'default',
  ) => {
    setActivity((current) =>
      [
        {
          id: createId('activity'),
          actor,
          action,
          target,
          at: Date.now(),
          tone,
        },
        ...current,
      ].slice(0, 12),
    );
  };

  const pushToast = (toast: Omit<Toast, 'id'>) => {
    const id = createId('toast');
    setToasts((current) => [...current.slice(-3), { ...toast, id }]);
    if (!toast.action && toast.tone !== 'error') {
      window.setTimeout(() => {
        setToasts((current) => current.filter((item) => item.id !== id));
      }, 4200);
    }
  };

  const clearOperationToasts = (operationId: string) => {
    setToasts((current) =>
      current.filter((toast) => toast.operationId !== operationId),
    );
  };

  const addOperation = (operation: Operation) => {
    const next = [operation, ...operationsRef.current].slice(0, 12);
    operationsRef.current = next;
    setOperations(next);
  };

  const patchOperation = (
    operationId: string,
    patch: Partial<Operation>,
  ) => {
    const next = operationsRef.current.map((operation) =>
      operation.id === operationId
        ? { ...operation, ...patch }
        : operation,
    );
    operationsRef.current = next;
    setOperations(next);
  };

  const consumeConfig = (): SimulationConfig => {
    const runConfig = { ...config };
    if (config.failNext) {
      setConfig((current) => ({ ...current, failNext: false }));
    }
    return runConfig;
  };

  const createTask = (draft: TaskDraft) => {
    const operationId = createId('op');
    const temporaryId = `temp-${operationId}`;
    const operation: Operation = {
      id: operationId,
      idempotencyKey: `create:${operationId}`,
      kind: 'create',
      taskId: temporaryId,
      taskTitle: draft.title,
      label: `新增「${draft.title}」`,
      status: 'pending',
      attempt: 1,
      createdAt: Date.now(),
      canCancel: true,
      canRetry: false,
    };

    payloadsRef.current.set(operationId, {
      kind: 'create',
      taskId: temporaryId,
      draft,
    });
    addOperation(operation);
    replaceTasks((current) => [
      optimisticTask(draft, temporaryId, operationId, 'create'),
      ...current,
    ]);
    addActivity(CURRENT_USER, '创建了任务', draft.title);
    void runMutation(operationId);
  };

  const updateTask = (taskId: string, draft: TaskDraft) => {
    const currentTask = tasksRef.current.find((task) => task.id === taskId);
    if (!currentTask || currentTask.pendingOperationId) return;

    const base = cloneTask(currentTask);
    const fields = changedFields(taskToDraft(base), draft);
    if (fields.length === 0) return;

    const operationId = createId('op');
    const operation: Operation = {
      id: operationId,
      idempotencyKey: `update:${operationId}`,
      kind: 'update',
      taskId,
      taskTitle: draft.title,
      label: `编辑「${draft.title}」`,
      status: 'pending',
      attempt: 1,
      createdAt: Date.now(),
      canCancel: true,
      canRetry: false,
    };

    payloadsRef.current.set(operationId, {
      kind: 'update',
      taskId,
      draft,
      base,
    });
    addOperation(operation);
    replaceTasks((current) =>
      current.map((task) =>
        task.id === taskId
          ? updateTaskView({ ...task, ...draft }, operationId, 'update')
          : task,
      ),
    );
    addActivity(CURRENT_USER, '编辑了任务', draft.title);
    void runMutation(operationId);
  };

  const deleteTask = (taskId: string) => {
    const currentTask = tasksRef.current.find((task) => task.id === taskId);
    if (!currentTask || currentTask.pendingOperationId) return;

    const operationId = createId('op');
    const operation: Operation = {
      id: operationId,
      idempotencyKey: `delete:${operationId}`,
      kind: 'delete',
      taskId,
      taskTitle: currentTask.title,
      label: `删除「${currentTask.title}」`,
      status: 'pending',
      attempt: 1,
      createdAt: Date.now(),
      canCancel: true,
      canRetry: false,
    };

    payloadsRef.current.set(operationId, {
      kind: 'delete',
      taskId,
      base: cloneTask(currentTask),
      index: tasksRef.current.findIndex((task) => task.id === taskId),
    });
    addOperation(operation);
    replaceTasks((current) => current.filter((task) => task.id !== taskId));
    addActivity(CURRENT_USER, '删除了任务', currentTask.title, 'warning');
    pushToast({
      tone: 'info',
      title: '正在删除',
      message: `「${currentTask.title}」已从列表移除，等待服务端确认。`,
      actionLabel: '取消删除',
      action: 'cancel',
      operationId,
    });
    void runMutation(operationId);
  };

  const runMutation = async (operationId: string, isRetry = false) => {
    const payload = payloadsRef.current.get(operationId);
    const operation = operationsRef.current.find(
      (item) => item.id === operationId,
    );
    if (!payload || !operation) return;

    const runConfig = consumeConfig();
    const controller = new AbortController();
    controllersRef.current.set(operationId, controller);
    patchOperation(operationId, {
      status: isRetry ? 'retrying' : 'pending',
      canCancel: true,
      canRetry: false,
      error: undefined,
    });

    const localFields =
      payload.kind === 'update' && payload.base && payload.draft
        ? changedFields(taskToDraft(payload.base), payload.draft)
        : [];

    if (
      runConfig.autoConcurrent &&
      payload.kind === 'update' &&
      localFields.length > 0
    ) {
      window.setTimeout(() => {
        if (!controllersRef.current.has(operationId)) return;
        const edit = server.simulateColleagueEdit(
          payload.taskId,
          localFields,
        );
        if (edit) {
          addActivity(
            CONCURRENT_EDITOR,
            '在同一请求期间修改了',
            edit.task.title,
            'warning',
          );
        }
      }, Math.max(160, Math.round(runConfig.latencyMs * 0.48)));
    }

    try {
      const result = await server.mutate(
        {
          idempotencyKey: operation.idempotencyKey,
          actor: CURRENT_USER,
          kind: payload.kind,
          taskId: payload.taskId,
          draft: payload.draft,
          base: payload.base,
        },
        runConfig,
        controller.signal,
      );

      settleSuccess(operationId, payload, result.task, result.idempotentReplay);
    } catch (error) {
      const wasCancelled =
        error instanceof RequestCancelledError || controller.signal.aborted;
      if (wasCancelled) {
        settleCancelled(operationId, payload);
      } else {
        settleFailure(
          operationId,
          payload,
          error instanceof Error ? error.message : '未知写入错误',
        );
      }
    } finally {
      controllersRef.current.delete(operationId);
    }
  };

  const settleSuccess = (
    operationId: string,
    payload: OperationPayload,
    serverTask: Task | null,
    idempotentReplay: boolean,
  ) => {
    clearOperationToasts(operationId);

    if (payload.kind === 'create' && serverTask) {
      replaceTasks((current) => {
        const withoutTarget = current.filter(
          (task) =>
            task.id !== payload.taskId && task.id !== serverTask.id,
        );
        return [cloneTask(serverTask), ...withoutTarget];
      });
      pushToast({
        tone: 'success',
        title: idempotentReplay ? '重试已去重' : '任务已创建',
        message: idempotentReplay
          ? '幂等键匹配到已提交结果，没有生成重复项目。'
          : `「${serverTask.title}」已同步到服务端。`,
      });
      addActivity(
        CURRENT_USER,
        idempotentReplay ? '幂等重试了任务' : '同步创建了任务',
        serverTask.title,
        'success',
      );
    }

    if (payload.kind === 'update' && serverTask) {
      replaceTasks((current) =>
        current.map((task) =>
          task.id === payload.taskId ? cloneTask(serverTask) : task,
        ),
      );
      addActivity(CURRENT_USER, '保存了修改', serverTask.title, 'success');
    }

    if (payload.kind === 'delete') {
      addActivity(
        CURRENT_USER,
        '确认删除了任务',
        payload.base?.title ?? '任务',
        'success',
      );
      pushToast({
        tone: 'success',
        title: '删除已完成',
        message: `「${payload.base?.title ?? '任务'}」已从服务端删除。`,
      });
    }

    patchOperation(operationId, {
      status: 'succeeded',
      canCancel: false,
      canRetry: false,
      error: undefined,
    });
  };

  const restoreTask = (task: Task, index?: number) => {
    replaceTasks((current) => {
      if (current.some((item) => item.id === task.id)) {
        return current.map((item) =>
          item.id === task.id ? cloneTask(task) : item,
        );
      }
      const next = [...current];
      const targetIndex = Math.max(
        0,
        Math.min(index ?? 0, next.length),
      );
      next.splice(targetIndex, 0, cloneTask(task));
      return next;
    });
  };

  const rollbackUpdate = (
    operationId: string,
    payload: OperationPayload,
  ): FieldConflict[] => {
    if (!payload.base || !payload.draft) return [];

    const remote = server.getTaskSnapshot(payload.taskId);
    const next = remote ? cloneTask(remote) : cloneTask(payload.base);
    const fieldConflicts: FieldConflict[] = [];

    (Object.keys(payload.draft) as TaskField[]).forEach((field) => {
      const localChanged = payload.draft![field] !== payload.base![field];
      const remoteChanged = remote
        ? remote.fieldVersions[field] > payload.base!.fieldVersions[field] &&
          remote[field] !== payload.base![field]
        : false;

      if (localChanged && remoteChanged) {
        fieldConflicts.push({
          field,
          localValue: payload.draft![field],
          remoteValue: remote![field],
          baseValue: payload.base![field],
          remoteEditor: remote!.updatedBy,
        });
      } else if (localChanged) {
        Object.assign(next, { [field]: payload.base![field] });
      }
    });

    replaceTasks((current) =>
      current.map((task) =>
        task.id === payload.taskId ? next : task,
      ),
    );

    return fieldConflicts;
  };

  const beginConflict = (
    operationId: string,
    payload: OperationPayload,
    fields: FieldConflict[],
    taskTitle: string,
    remoteEditor: string,
  ) => {
    const conflict: ConflictGroup = {
      id: `conflict-${operationId}`,
      operationId,
      taskId: payload.taskId,
      taskTitle,
      remoteEditor,
      createdAt: Date.now(),
      fields,
    };
    setConflicts((current) => [
      conflict,
      ...current.filter((item) => item.operationId !== operationId),
    ]);
    return conflict;
  };

  const settleFailure = (
    operationId: string,
    payload: OperationPayload,
    message: string,
  ) => {
    clearOperationToasts(operationId);

    if (payload.kind === 'create') {
      replaceTasks((current) =>
        current.filter((task) => task.id !== payload.taskId),
      );
      patchOperation(operationId, {
        status: 'failed',
        canCancel: false,
        canRetry: true,
        error: message,
      });
      addActivity(
        CURRENT_USER,
        '新增失败，已撤销临时项目',
        payload.draft?.title ?? '任务',
        'danger',
      );
      pushToast({
        tone: 'error',
        title: '新增延迟失败',
        message: `已移除临时项目；重试会复用同一幂等键。`,
        actionLabel: '重试',
        action: 'retry',
        operationId,
      });
      return;
    }

    if (payload.kind === 'update') {
      const fieldConflicts = rollbackUpdate(operationId, payload);
      const remote = server.getTaskSnapshot(payload.taskId);
      const hasConflict = fieldConflicts.length > 0;
      let conflictId: string | undefined;

      if (hasConflict) {
        const taskTitle = remote?.title ?? payload.draft?.title ?? '任务';
        const conflict = beginConflict(
          operationId,
          payload,
          fieldConflicts,
          taskTitle,
          remote?.updatedBy ?? CONCURRENT_EDITOR,
        );
        conflictId = conflict.id;
      }

      patchOperation(operationId, {
        status: 'failed',
        canCancel: false,
        canRetry: !hasConflict,
        error: message,
      });
      addActivity(
        CURRENT_USER,
        hasConflict
          ? '编辑失败，检测到并发冲突'
          : '编辑失败，已回滚该任务',
        payload.draft?.title ?? '任务',
        'danger',
      );
      pushToast({
        tone: hasConflict ? 'warning' : 'error',
        title: hasConflict
          ? `${fieldConflicts.length} 个字段存在并发冲突`
          : '编辑延迟失败',
        message: hasConflict
          ? '回滚时保留了同事的新值；请检查冲突字段。'
          : '只回滚了当前任务，其他条目未受影响。',
        actionLabel: hasConflict ? '查看冲突' : '重试',
        action: hasConflict ? 'open-conflict' : 'retry',
        operationId,
        conflictId,
      });
      return;
    }

    const remote = server.getTaskSnapshot(payload.taskId);
    const restored = remote ?? payload.base;
    if (restored) restoreTask(restored, payload.index);
    patchOperation(operationId, {
      status: 'failed',
      canCancel: false,
      canRetry: true,
      error: message,
    });
    addActivity(
      CURRENT_USER,
      '删除失败，已恢复该任务',
      payload.base?.title ?? '任务',
      'danger',
    );
    pushToast({
      tone: 'error',
      title: '删除延迟失败',
      message: '只恢复了被删除的任务，列表其他内容保持原样。',
      actionLabel: '重试',
      action: 'retry',
      operationId,
    });
  };

  const settleCancelled = (
    operationId: string,
    payload: OperationPayload,
  ) => {
    clearOperationToasts(operationId);

    if (payload.kind === 'create') {
      replaceTasks((current) =>
        current.filter((task) => task.id !== payload.taskId),
      );
      addActivity(
        CURRENT_USER,
        '取消了新增',
        payload.draft?.title ?? '任务',
        'warning',
      );
    }

    if (payload.kind === 'update') {
      const fieldConflicts = rollbackUpdate(operationId, payload);
      const remote = server.getTaskSnapshot(payload.taskId);
      let conflict: ConflictGroup | undefined;
      if (fieldConflicts.length > 0) {
        conflict = beginConflict(
          operationId,
          payload,
          fieldConflicts,
          remote?.title ?? payload.draft?.title ?? '任务',
          remote?.updatedBy ?? CONCURRENT_EDITOR,
        );
      }
      addActivity(
        CURRENT_USER,
        '取消了编辑',
        payload.draft?.title ?? '任务',
        'warning',
      );
      pushToast({
        tone: 'warning',
        title: '已取消编辑',
        message: conflict
          ? '本地改动已撤销；同事在期间修改的字段需要确认。'
          : '请求已中止，当前条目已恢复。',
        actionLabel: conflict ? '查看冲突' : undefined,
        action: conflict ? 'open-conflict' : undefined,
        operationId,
        conflictId: conflict?.id,
      });
    }

    if (payload.kind === 'delete') {
      const restored =
        server.getTaskSnapshot(payload.taskId) ?? payload.base;
      if (restored) restoreTask(restored, payload.index);
      addActivity(
        CURRENT_USER,
        '取消了删除',
        payload.base?.title ?? '任务',
        'warning',
      );
      pushToast({
        tone: 'info',
        title: '已取消删除',
        message: '任务已恢复，服务端未执行删除。',
      });
    }

    patchOperation(operationId, {
      status: 'cancelled',
      canCancel: false,
      canRetry: false,
      error: undefined,
    });
  };

  const cancelOperation = (operationId: string) => {
    const controller = controllersRef.current.get(operationId);
    if (!controller) return;
    patchOperation(operationId, { canCancel: false });
    controller.abort();
  };

  const retryOperation = (operationId: string) => {
    const operation = operationsRef.current.find(
      (item) => item.id === operationId,
    );
    const payload = payloadsRef.current.get(operationId);
    if (!operation || !payload || operation.status !== 'failed') return;

    const unresolvedConflict = conflicts.some(
      (conflict) => conflict.operationId === operationId,
    );
    if (unresolvedConflict) {
      pushToast({
        tone: 'warning',
        title: '请先处理冲突',
        message: '并发字段确认后才能重新提交这次修改。',
      });
      return;
    }

    clearOperationToasts(operationId);

    if (payload.kind === 'create' && payload.draft) {
      replaceTasks((current) => [
        optimisticTask(
          payload.draft!,
          payload.taskId,
          operationId,
          'create',
        ),
        ...current.filter((task) => task.id !== payload.taskId),
      ]);
    }

    if (payload.kind === 'update' && payload.draft) {
      const currentTask = tasksRef.current.find(
        (task) => task.id === payload.taskId,
      );
      if (!currentTask) return;
      payload.base = cloneTask(currentTask);
      payloadsRef.current.set(operationId, payload);
      replaceTasks((current) =>
        current.map((task) =>
          task.id === payload.taskId
            ? updateTaskView(
                { ...task, ...payload.draft },
                operationId,
                'update',
              )
            : task,
        ),
      );
    }

    if (payload.kind === 'delete') {
      const currentTask = tasksRef.current.find(
        (task) => task.id === payload.taskId,
      );
      if (currentTask) {
        payload.base = cloneTask(currentTask);
        payload.index = tasksRef.current.findIndex(
          (task) => task.id === payload.taskId,
        );
        payloadsRef.current.set(operationId, payload);
        replaceTasks((current) =>
          current.filter((task) => task.id !== payload.taskId),
        );
      }
    }

    patchOperation(operationId, {
      attempt: operation.attempt + 1,
      status: 'retrying',
      canCancel: true,
      canRetry: false,
      error: undefined,
    });
    addActivity(
      CURRENT_USER,
      '重试了写入',
      operation.taskTitle,
      'warning',
    );
    void runMutation(operationId, true);
  };

  const resolveConflict = (
    conflictId: string,
    strategy: 'remote' | 'local',
  ) => {
    const conflict = conflicts.find((item) => item.id === conflictId);
    if (!conflict) return;

    setConflicts((current) =>
      current.filter((item) => item.id !== conflictId),
    );
    setToasts((current) =>
      current.filter(
        (toast) =>
          toast.conflictId !== conflictId &&
          toast.operationId !== conflict.operationId,
      ),
    );

    if (strategy === 'remote') {
      pushToast({
        tone: 'success',
        title: '已采用同事版本',
        message: '冲突已关闭，服务端最新字段保持不变。',
      });
      return;
    }

    const currentTask = tasksRef.current.find(
      (task) => task.id === conflict.taskId,
    );
    if (!currentTask) {
      pushToast({
        tone: 'error',
        title: '任务已不存在',
        message: '无法重新提交本地版本。',
      });
      return;
    }

    const merged = {
      ...taskToDraft(currentTask),
    } as Record<TaskField, string>;
    conflict.fields.forEach((field) => {
      merged[field.field] = field.localValue;
    });

    pushToast({
      tone: 'info',
      title: '正在重新提交',
      message: '已将你选择的字段作为一次新修改写入服务端。',
    });
    updateTask(conflict.taskId, merged as unknown as TaskDraft);
  };

  const simulateColleagueEditNow = (requestedTaskId?: string) => {
    const pendingUpdate = operationsRef.current.find(
      (operation) =>
        operation.kind === 'update' &&
        (operation.status === 'pending' ||
          operation.status === 'retrying'),
    );
    const target =
      tasksRef.current.find(
        (task) => task.id === (requestedTaskId ?? pendingUpdate?.taskId),
      ) ??
      tasksRef.current.find(
        (task) =>
          !task.pendingOperationId && task.status !== 'done',
      ) ??
      tasksRef.current[0];
    if (!target) return;

    const pendingPayload = pendingUpdate
      ? payloadsRef.current.get(pendingUpdate.id)
      : undefined;
    const preferredFields =
      pendingPayload?.base && pendingPayload.draft
        ? changedFields(
            taskToDraft(pendingPayload.base),
            pendingPayload.draft,
          )
        : [];
    const edit = server.simulateColleagueEdit(
      target.id,
      preferredFields,
    );
    if (!edit) return;

    addActivity(
      CONCURRENT_EDITOR,
      pendingPayload ? '在保存期间修改了' : '修改了',
      edit.task.title,
      'warning',
    );

    if (!pendingPayload) {
      replaceTasks((current) =>
        current.map((task) =>
          task.id === edit.task.id ? cloneTask(edit.task) : task,
        ),
      );
      pushToast({
        tone: 'info',
        title: `${CONCURRENT_EDITOR} 更新了任务`,
        message: '最新字段已同步到列表。',
      });
    } else {
      pushToast({
        tone: 'warning',
        title: `${CONCURRENT_EDITOR} 也编辑了同一任务`,
        message: '若本次保存失败，重合字段会进入冲突提示。',
      });
    }
  };

  const dismissToast = (toastId: string) => {
    setToasts((current) =>
      current.filter((toast) => toast.id !== toastId),
    );
  };

  return {
    tasks,
    operations,
    conflicts,
    activity,
    toasts,
    config,
    setConfig,
    createTask,
    updateTask,
    deleteTask,
    cancelOperation,
    retryOperation,
    resolveConflict,
    simulateColleagueEditNow,
    dismissToast,
  };
}
