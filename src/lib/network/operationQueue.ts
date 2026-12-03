import { get, writable } from 'svelte/store';
import type {
  HttpMethod,
  OperationSafety,
  QueuedOperation
} from './types';

export interface EnqueueInput<T> {
  key: string;
  label: string;
  method: HttpMethod;
  url: string;
  safety?: OperationSafety;
  run: () => Promise<T>;
}

const SAFE_METHODS: ReadonlySet<string> = new Set(['GET', 'HEAD', 'OPTIONS']);

export function deriveSafety(method: HttpMethod): OperationSafety {
  return SAFE_METHODS.has(method) ? 'safe' : 'dangerous';
}

export interface QueueController {
  operations: import('svelte/store').Readable<QueuedOperation[]>;
  /** 待处理的危险操作数量（恢复后需要用户逐个确认） */
  pendingDangerousCount: import('svelte/store').Readable<number>;
  enqueue: <T>(input: EnqueueInput<T>) => {
    operation: QueuedOperation<T>;
    deduped: boolean;
  };
  /** 用户显式确认危险操作，确认后可手动执行 */
  confirm: (id: string) => void;
  cancel: (id: string) => void;
  remove: (id: string) => void;
  /**
   * 网络恢复后调用：只自动执行安全操作；
   * 危险操作保留在队列中等待 confirm + runOnce。
   */
  flushSafe: () => Promise<void>;
  runOnce: (id: string) => Promise<void>;
  clearFinished: () => void;
}

let idSequence = 0;

function newId(): string {
  idSequence += 1;
  return `op-${Date.now().toString(36)}-${idSequence}`;
}

export function createOperationQueue(
  now: () => number = () => Date.now()
): QueueController {
  const store = writable<QueuedOperation[]>([]);
  const pendingStore = writable(0);

  const recomputePending = (items: QueuedOperation[]) => {
    pendingStore.set(
      items.filter(
        (item) =>
          item.status === 'queued' &&
          item.safety === 'dangerous' &&
          !item.confirmedByUser
      ).length
    );
  };

  const mutate = (
    id: string,
    patch: Partial<QueuedOperation> | ((op: QueuedOperation) => QueuedOperation)
  ) => {
    store.update((items) => {
      const next = items.map((item) => {
        if (item.id !== id) return item;
        return typeof patch === 'function' ? patch(item) : { ...item, ...patch };
      });
      recomputePending(next);
      return next;
    });
  };

  const enqueue = <T,>(input: EnqueueInput<T>) => {
    const safety = input.safety ?? deriveSafety(input.method);
    let deduped = false;
    let created: QueuedOperation<T> | undefined;

    store.update((items) => {
      const existing = items.find(
        (item) => item.key === input.key && item.status === 'queued'
      );
      if (existing) {
        deduped = true;
        created = existing as QueuedOperation<T>;
        return items;
      }
      const operation: QueuedOperation<T> = {
        id: newId(),
        key: input.key,
        label: input.label,
        method: input.method,
        url: input.url,
        safety,
        status: 'queued',
        enqueuedAt: now(),
        attempts: 0,
        confirmedByUser: false,
        run: input.run
      };
      created = operation;
      const next = [...items, operation];
      recomputePending(next);
      return next;
    });

    return { operation: created as QueuedOperation<T>, deduped };
  };

  const confirm = (id: string) => {
    mutate(id, (op) =>
      op.safety === 'dangerous' ? { ...op, confirmedByUser: true } : op
    );
  };

  const cancel = (id: string) => {
    mutate(id, (op) =>
      op.status === 'queued' || op.status === 'running'
        ? { ...op, status: 'canceled' }
        : op
    );
  };

  const remove = (id: string) => {
    store.update((items) => {
      const next = items.filter((item) => item.id !== id);
      recomputePending(next);
      return next;
    });
  };

  const runOnce = async (id: string) => {
    let eligible = false;
    store.update((items) => {
      const operation = items.find((item) => item.id === id);
      eligible =
        !!operation &&
        operation.status === 'queued' &&
        (operation.safety === 'safe' || operation.confirmedByUser);
      if (!eligible) {
        return items;
      }
      return items.map((item) =>
        item.id === id
          ? { ...item, status: 'running', attempts: item.attempts + 1 }
          : item
      );
    });

    if (!eligible) return;

    const operation = get(store).find((item) => item.id === id);
    if (!operation || operation.status !== 'running') return;

    try {
      await operation.run();
      mutate(id, { status: 'succeeded', lastError: undefined });
    } catch (error) {
      mutate(id, {
        status: 'failed',
        lastError: error instanceof Error ? error.message : String(error)
      });
    }
  };

  const flushSafe = async () => {
    let safeIds: string[] = [];
    store.update((items) => {
      safeIds = items
        .filter((item) => item.status === 'queued' && item.safety === 'safe')
        .map((item) => item.id);
      return items.map((item) =>
        safeIds.includes(item.id)
          ? { ...item, status: 'running', attempts: item.attempts + 1 }
          : item
      );
    });

    for (const id of safeIds) {
      const target = get(store).find((item) => item.id === id);
      if (!target || target.status !== 'running') continue;
      try {
        await target.run();
        mutate(id, { status: 'succeeded', lastError: undefined });
      } catch (error) {
        mutate(id, {
          status: 'failed',
          lastError: error instanceof Error ? error.message : String(error)
        });
      }
    }
  };

  const clearFinished = () => {
    store.update((items) => {
      const next = items.filter(
        (item) =>
          item.status !== 'succeeded' &&
          item.status !== 'failed' &&
          item.status !== 'canceled'
      );
      recomputePending(next);
      return next;
    });
  };

  return {
    operations: { subscribe: store.subscribe },
    pendingDangerousCount: { subscribe: pendingStore.subscribe },
    enqueue,
    confirm,
    cancel,
    remove,
    flushSafe,
    runOnce,
    clearFinished
  };
}
