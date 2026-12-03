import { get } from 'svelte/store';
import type {
  ConnectivitySnapshot,
  ConnectivityTransition
} from './types';
import type { ConnectivityController } from './connectivity';
import type { NotificationController } from './notifications';
import type { QueueController } from './operationQueue';

const BANNER_TOPIC = 'connectivity';

export interface Coordinator {
  destroy: () => void;
}

type Unsubscriber = () => void;

/**
 * 协调三大 store：
 * 1. 迁移事件 -> 单主题横幅（同主题替换，连续事件不叠加）
 * 2. 恢复 -> 自动放行安全队列，危险操作保持等待确认
 * 3. 慢网络 -> 非粘性提示，不与横幅堆叠
 */
export function createCoordinator(init: {
  connectivity: ConnectivityController;
  notifications: NotificationController;
  queue: QueueController;
  onRecovery?: (snapshot: ConnectivitySnapshot) => void;
}): Coordinator {
  const unsubscribers: Unsubscriber[] = [];

  unsubscribers.push(
    init.connectivity.transitions.subscribe((transition) => {
      if (!transition) return;
      handleTransition(
        transition,
        get(init.connectivity.snapshot),
        init.notifications,
        init.queue,
        init.onRecovery
      );
    })
  );

  return {
    destroy() {
      unsubscribers.forEach((unsubscribe) => unsubscribe());
    }
  };
}

function handleTransition(
  transition: ConnectivityTransition,
  snapshot: ConnectivitySnapshot,
  notifications: NotificationController,
  queue: QueueController,
  onRecovery?: (snapshot: ConnectivitySnapshot) => void
): void {
  switch (transition.to) {
    case 'offline':
      notifications.push({
        topic: BANNER_TOPIC,
        title: '网络已断开',
        message: '当前为全局断网状态，操作已安全暂存，恢复后需手动确认危险操作。',
        level: 'error',
        sticky: true
      });
      break;

    case 'reconnecting':
      notifications.push({
        topic: BANNER_TOPIC,
        title: transition.from === 'offline' ? '正在重新连接…' : '服务暂时不可用',
        message: '浏览器在线但探测失败，正在重试，请稍候。',
        level: 'warning',
        sticky: true
      });
      break;

    case 'slow':
      notifications.push({
        topic: BANNER_TOPIC,
        title: '网络较慢',
        message: '请求仍可完成，但响应延迟较高，请耐心等待。',
        level: 'warning',
        sticky: true
      });
      break;

    case 'online': {
      notifications.dismissTopic(BANNER_TOPIC);
      notifications.push({
        topic: 'connectivity-recovered',
        title: '网络已恢复',
        message: '连接恢复正常，暂存的安全操作将自动继续。',
        level: 'success',
        sticky: false,
        ttlMs: 3500
      });
      void queue.flushSafe().then(() => onRecovery?.(snapshot));
      break;
    }
  }
}
