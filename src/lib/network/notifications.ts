import { writable } from 'svelte/store';
import type { Notification } from './types';

export interface PushOptions {
  topic: Notification['topic'];
  title: string;
  message?: string;
  level?: Notification['level'];
  sticky?: boolean;
  /** 非粘性通知的存活时间（ms），默认 4 秒 */
  ttlMs?: number;
}

export interface NotificationController {
  notifications: import('svelte/store').Readable<Notification[]>;
  push: (options: PushOptions) => Notification;
  dismiss: (id: string) => void;
  /** 关闭某个主题的当前通知（如恢复后移除断网横幅） */
  dismissTopic: (topic: string) => void;
  clear: () => void;
  destroy: () => void;
}

let sequence = 0;

function nextId(): string {
  sequence += 1;
  return `n-${Date.now().toString(36)}-${sequence}`;
}

/**
 * 按 topic 收敛通知：
 * 连续网络事件命中同一 topic 时只替换内容并重置计时，
 * 不会出现重复 toast 或叠加横幅。
 */
export function createNotificationStore(
  now: () => number = () => Date.now()
): NotificationController {
  const store = writable<Notification[]>([]);
  const timers = new Map<string, ReturnType<typeof setTimeout>>();

  const clearTimer = (id: string) => {
    const timer = timers.get(id);
    if (timer) {
      clearTimeout(timer);
      timers.delete(id);
    }
  };

  const dismiss = (id: string) => {
    clearTimer(id);
    store.update((items) => items.filter((item) => item.id !== id));
  };

  const push = (options: PushOptions): Notification => {
    const notification: Notification = {
      id: nextId(),
      topic: options.topic,
      title: options.title,
      message: options.message,
      level: options.level ?? 'info',
      createdAt: now(),
      sticky: options.sticky ?? false
    };

    store.update((items) => {
      const existing = items.find((item) => item.topic === options.topic);
      if (existing) {
        clearTimer(existing.id);
        return items.map((item) =>
          item.topic === options.topic ? notification : item
        );
      }
      return [...items, notification];
    });

    if (!notification.sticky) {
      const ttl = options.ttlMs ?? 4000;
      timers.set(
        notification.id,
        setTimeout(() => dismiss(notification.id), ttl)
      );
    }
    return notification;
  };

  const dismissTopic = (topic: string) => {
    store.update((items) => {
      for (const item of items) {
        if (item.topic === topic) clearTimer(item.id);
      }
      return items.filter((item) => item.topic !== topic);
    });
  };

  const clear = () => {
    timers.forEach((timer) => clearTimeout(timer));
    timers.clear();
    store.set([]);
  };

  return {
    notifications: { subscribe: store.subscribe },
    push,
    dismiss,
    dismissTopic,
    clear,
    destroy: clear
  };
}
