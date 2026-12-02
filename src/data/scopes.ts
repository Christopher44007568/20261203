import type { ScopeDef, ScopeId } from '../types';

/** 作用域按优先级从高到低排列 */
export const SCOPES: ScopeDef[] = [
  {
    id: 'user',
    label: '个人偏好',
    shortLabel: '个人',
    description: '仅保存在当前浏览器，优先级最高，覆盖项目与全局层。',
    precedence: 3,
  },
  {
    id: 'project',
    label: '当前项目',
    shortLabel: '项目',
    description: '作用于本工作区（uid5-0057）的本地配置层。',
    precedence: 2,
  },
  {
    id: 'global',
    label: '全局默认',
    shortLabel: '全局',
    description: '本地基础层；未在项目 / 个人层设置时继承此层与目录默认值。',
    precedence: 1,
  },
];

export const SCOPE_ORDER: ScopeId[] = SCOPES.map((scope) => scope.id);

export const SCOPE_MAP: Record<ScopeId, ScopeDef> = SCOPES.reduce(
  (acc, scope) => {
    acc[scope.id] = scope;
    return acc;
  },
  {} as Record<ScopeId, ScopeDef>,
);

export function isScopeId(value: unknown): value is ScopeId {
  return value === 'global' || value === 'project' || value === 'user';
}
