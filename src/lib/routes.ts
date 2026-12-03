import type { RouteDefinition } from './router/types';
import { auth } from './demo/auth.svelte';
import {
  createAlwaysFailingModuleLoader,
  createFlakyModuleLoader,
  createTransientUnknownLoader,
} from './demo/faults.svelte';
import {
  DASHBOARD_STATS,
  PROJECTS,
  delay,
  findProject,
} from './demo/data';
import { ForbiddenError, ResourceNotFoundError } from './errors/types';

/**
 * 路由注册表。
 * 所有页面组件均通过动态 import 懒加载，Vite 会为每个页面切出独立 chunk，
 * 从而让“模块加载失败”成为真实可发生的路由级故障。
 */
export const routes: RouteDefinition[] = [
  {
    pattern: '/',
    name: 'home',
    title: '首页 · 路由错误恢复',
    match: (pathname) => (pathname === '/' ? {} : null),
    loadComponent: () => import('../routes/HomePage.svelte'),
    nav: true,
  },
  {
    pattern: '/dashboard',
    name: 'dashboard',
    title: '仪表盘 · 路由错误恢复',
    match: (pathname) => (pathname === '/dashboard' ? {} : null),
    loadComponent: () => import('../routes/DashboardPage.svelte'),
    load: () => delay(DASHBOARD_STATS, 160),
    nav: true,
  },
  {
    pattern: '/projects',
    name: 'projects',
    title: '项目列表 · 路由错误恢复',
    match: (pathname) => (pathname === '/projects' ? {} : null),
    loadComponent: () => import('../routes/ProjectsIndexPage.svelte'),
    load: () => delay(PROJECTS, 120),
    nav: true,
  },
  {
    pattern: '/projects/:id',
    name: 'project-detail',
    title: '项目详情 · 路由错误恢复',
    match: (pathname) => {
      const segments = pathname.split('/').filter(Boolean);
      if (segments.length !== 2 || segments[0] !== 'projects') return null;
      return { id: decodeURIComponent(segments[1]) };
    },
    loadComponent: () => import('../routes/ProjectDetailPage.svelte'),
    load: ({ params }) => {
      const project = findProject(params.id);
      if (!project) {
        throw new ResourceNotFoundError(`项目 #${params.id} 不存在或已被删除`, {
          status: 404,
          details: { resource: 'project', id: params.id },
        });
      }
      return delay(project, 120);
    },
  },
  {
    pattern: '/admin',
    name: 'admin',
    title: '管理后台 · 路由错误恢复',
    match: (pathname) => (pathname === '/admin' ? {} : null),
    loadComponent: () => import('../routes/AdminPage.svelte'),
    load: ({ auth: contextAuth }) => {
      if (contextAuth.role !== 'admin') {
        throw new ForbiddenError('管理控制台仅对管理员开放（当前身份：访客）', {
          status: 403,
          details: { requiredRole: 'admin', currentRole: contextAuth.role },
        });
      }
      return delay(
        {
          members: [
            { name: '林晓', role: '管理员', lastActive: '刚刚' },
            { name: '陈默', role: '运维', lastActive: '5 分钟前' },
            { name: '周岚', role: '审计', lastActive: '1 小时前' },
          ],
          guardedMetric: '权限校验通过：本次路由加载携带了 admin 身份。',
        },
        160,
      );
    },
    nav: true,
  },
  {
    pattern: '/lab',
    name: 'lab',
    title: '故障演练 · 路由错误恢复',
    match: (pathname) => (pathname === '/lab' ? {} : null),
    loadComponent: () => import('../routes/LabIndexPage.svelte'),
    nav: true,
  },
  {
    pattern: '/lab/module-retry',
    name: 'lab-module-retry',
    title: '模块加载失败（可恢复）· 故障演练',
    match: (pathname) =>
      pathname === '/lab/module-retry' ? {} : null,
    // 前两次模块加载被注入失败，第三次调用真实动态 import 成功。
    loadComponent: createFlakyModuleLoader(
      'module-retry',
      () => import('../routes/ModuleRetryPage.svelte'),
      2,
    ),
  },
  {
    pattern: '/lab/module-stuck',
    name: 'lab-module-stuck',
    title: '模块加载失败（持续）· 故障演练',
    match: (pathname) => (pathname === '/lab/module-stuck' ? {} : null),
    // 始终失败：用于验证 3 次重试封顶，不再无限循环。
    loadComponent: createAlwaysFailingModuleLoader('module-stuck'),
  },
  {
    pattern: '/lab/unknown',
    name: 'lab-unknown',
    title: '未知异常（瞬时恢复）· 故障演练',
    match: (pathname) => (pathname === '/lab/unknown' ? {} : null),
    loadComponent: () => import('../routes/UnknownRecoveredPage.svelte'),
    // 首次数据加载抛出未分类异常，重试后恢复。
    load: createTransientUnknownLoader('unknown'),
  },
];

/** 供页头导航使用的一级路由。 */
export const navRoutes = routes.filter((route) => route.nav);

/** 单例身份对象与路由上下文使用同一状态。 */
export { auth };
