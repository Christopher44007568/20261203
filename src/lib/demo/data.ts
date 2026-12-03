/** 演示数据：项目资源与仪表盘指标（模拟异步接口）。 */

export interface Project {
  id: string;
  name: string;
  owner: string;
  status: '进行中' | '已交付' | '规划中';
  progress: number;
  summary: string;
  updatedAt: string;
}

export const PROJECTS: Project[] = [
  {
    id: '42',
    name: '路由错误恢复平台',
    owner: '林晓',
    status: '进行中',
    progress: 72,
    summary: '为 Svelte 路由补齐分类错误面板、有限重试与焦点/历史管理。',
    updatedAt: '2026-12-02',
  },
  {
    id: '7',
    name: '分片加载监控',
    owner: '陈默',
    status: '进行中',
    progress: 45,
    summary: '采集 ChunkLoadError 并触发单模块按需重拉。',
    updatedAt: '2026-11-28',
  },
  {
    id: '19',
    name: '权限审计看板',
    owner: '周岚',
    status: '规划中',
    progress: 12,
    summary: '401/403 事件聚合与最小权限提示。',
    updatedAt: '2026-11-20',
  },
  {
    id: '88',
    name: '历史与焦点回归套件',
    owner: '赵启',
    status: '已交付',
    progress: 100,
    summary: '覆盖浏览器后退、错误页焦点归还与键盘路径。',
    updatedAt: '2026-11-15',
  },
];

export function findProject(id: string): Project | undefined {
  return PROJECTS.find((project) => project.id === id);
}

export interface DashboardStats {
  routeModules: number;
  recoveredToday: number;
  failureKinds: { kind: string; count: number }[];
  weekly: { day: string; value: number }[];
}

export const DASHBOARD_STATS: DashboardStats = {
  routeModules: 12,
  recoveredToday: 38,
  failureKinds: [
    { kind: '模块加载', count: 14 },
    { kind: '权限不足', count: 6 },
    { kind: '资源缺失', count: 9 },
    { kind: '未知异常', count: 3 },
  ],
  weekly: [
    { day: '周一', value: 12 },
    { day: '周二', value: 19 },
    { day: '周三', value: 8 },
    { day: '周四', value: 22 },
    { day: '周五', value: 17 },
    { day: '周六', value: 5 },
    { day: '周日', value: 9 },
  ],
};

/** 模拟带延迟的异步数据获取。 */
export function delay<T>(value: T, ms = 180): Promise<T> {
  return new Promise((resolve) => setTimeout(() => resolve(value), ms));
}
