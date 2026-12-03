import type { ActivityEvent, Task } from './types.js';

/** 固定基准时间，保证样例数据在任何机器上渲染一致。 */
const BASE_TIME = Date.UTC(2026, 11, 3, 1, 30, 0);
const MINUTE = 60_000;

/** 固定样例任务集：覆盖已完成 / 进行中两种状态。 */
export const SAMPLE_TASKS: readonly Task[] = [
  {
    id: 't-1001',
    title: '确认适配器三模切换不刷新整页',
    done: true,
    createdAt: BASE_TIME - 12 * MINUTE,
    updatedAt: BASE_TIME - 10 * MINUTE,
  },
  {
    id: 't-1002',
    title: '在延迟模式下观察骨架屏与加载态',
    done: false,
    createdAt: BASE_TIME - 9 * MINUTE,
    updatedAt: BASE_TIME - 9 * MINUTE,
  },
  {
    id: 't-1003',
    title: '切换模式时取消在途请求并给出提示',
    done: false,
    createdAt: BASE_TIME - 7 * MINUTE,
    updatedAt: BASE_TIME - 7 * MINUTE,
  },
  {
    id: 't-1004',
    title: '失败恢复后仅重试受影响区域与未完成操作',
    done: false,
    createdAt: BASE_TIME - 4 * MINUTE,
    updatedAt: BASE_TIME - 2 * MINUTE,
  },
  {
    id: 't-1005',
    title: '核对幂等键：已完成操作绝不重复提交',
    done: true,
    createdAt: BASE_TIME - 2 * MINUTE,
    updatedAt: BASE_TIME - MINUTE,
  },
];

/** 固定样例活动流（第二个独立数据区域）。 */
export const SAMPLE_ACTIVITY: readonly ActivityEvent[] = [
  {
    id: 'a-2001',
    at: BASE_TIME - 11 * MINUTE,
    kind: 'seed',
    message: '固定样例数据集已装载（5 条任务 / 4 条活动）',
  },
  {
    id: 'a-2002',
    at: BASE_TIME - 8 * MINUTE,
    kind: 'system',
    message: '本地适配器就绪：sample / delay / fail 三种模式可用',
  },
  {
    id: 'a-2003',
    at: BASE_TIME - 5 * MINUTE,
    kind: 'task',
    message: '任务「确认适配器三模切换不刷新整页」被标记完成',
  },
  {
    id: 'a-2004',
    at: BASE_TIME - MINUTE,
    kind: 'task',
    message: '任务「核对幂等键：已完成操作绝不重复提交」被标记完成',
  },
];

export function cloneTasks(tasks: readonly Task[]): Task[] {
  return tasks.map((task) => ({ ...task }));
}

export function cloneActivity(events: readonly ActivityEvent[]): ActivityEvent[] {
  return events.map((event) => ({ ...event }));
}
