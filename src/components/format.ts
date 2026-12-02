import type { ErrorType } from '../core/types';

export function formatTime(timestamp: number): string {
  const date = new Date(timestamp);
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ` +
    `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export const TYPE_LABELS: Record<ErrorType, string> = {
  script: '脚本异常',
  resource: '资源加载失败',
  promise: '未处理 Promise'
};

export const TYPE_BADGE: Record<ErrorType, string> = {
  script: 'type-script',
  resource: 'type-resource',
  promise: 'type-promise'
};

/** 相对时间，用于列表的“最近一次发生” */
export function formatRelative(timestamp: number, now = Date.now()): string {
  const diff = Math.max(0, now - timestamp);
  const minute = 60_000;
  const hour = 60 * minute;
  const day = 24 * hour;
  if (diff < minute) return '刚刚';
  if (diff < hour) return `${Math.floor(diff / minute)} 分钟前`;
  if (diff < day) return `${Math.floor(diff / hour)} 小时前`;
  if (diff < 30 * day) return `${Math.floor(diff / day)} 天前`;
  return formatTime(timestamp);
}

/** HTML 转义，所有来自错误对象的字符串渲染前都先经过这里 */
export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
