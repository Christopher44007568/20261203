import { describe, expect, it } from 'vitest';
import { classifyError, extractStatusCode } from './classify';
import {
  ForbiddenError,
  ModuleLoadError,
  ResourceNotFoundError,
  RouteError,
} from './types';

describe('classifyError 错误分类', () => {
  it('识别 Chrome / Firefox / Safari 的动态模块加载失败', () => {
    const chrome = new TypeError(
      'Failed to fetch dynamically imported module: http://127.0.0.1:5173/assets/HomePage-abc.js',
    );
    expect(classifyError(chrome).kind).toBe('module-load');

    const firefox = new Error(
      'error loading dynamically imported module: /assets/DashboardPage-x.js',
    );
    expect(classifyError(firefox).kind).toBe('module-load');

    const safari = new TypeError('Importing a module script failed.');
    expect(classifyError(safari).kind).toBe('module-load');
  });

  it('识别 webpack ChunkLoadError 名称与 Loading chunk 消息', () => {
    const chunk = new Error('Loading chunk 12 failed.');
    chunk.name = 'ChunkLoadError';
    const result = classifyError(chunk);
    expect(result.kind).toBe('module-load');
    expect(result.name).toBe('ChunkLoadError');

    const cssChunk = new Error('Loading CSS chunk 7 failed.');
    expect(classifyError(cssChunk).kind).toBe('module-load');
  });

  it('把 403 / 401 与中文权限消息归类为 forbidden', () => {
    expect(classifyError({ status: 403, message: 'Forbidden' }).kind).toBe('forbidden');
    expect(classifyError({ statusCode: 401, message: 'Unauthorized' }).kind).toBe('forbidden');
    expect(classifyError(new Error('权限不足，需要管理员角色')).kind).toBe('forbidden');
    expect(classifyError(new Error('登录已失效，请重新登录')).kind).toBe('forbidden');

    const wrapped = new Error('request failed');
    (wrapped as Error & { response?: { status: number } }).response = { status: 403 };
    expect(classifyError(wrapped).kind).toBe('forbidden');
  });

  it('把 404 与资源缺失消息归类为 not-found', () => {
    expect(classifyError({ status: 404, message: 'Not Found' }).kind).toBe('not-found');
    expect(classifyError(new Error('项目 #999 不存在或已被删除')).kind).toBe('not-found');
    expect(classifyError(new Error('页面不存在')).kind).toBe('not-found');
  });

  it('未匹配任何特征的异常归类为 unknown', () => {
    const error = new Error('Cannot read properties of undefined (reading "board")');
    const result = classifyError(error);
    expect(result.kind).toBe('unknown');
    expect(result.cause).toBe(error);
  });

  it('字符串与非 Error 对象也能安全分类', () => {
    expect(classifyError('Failed to fetch dynamically imported module: x').kind).toBe(
      'module-load',
    );
    expect(classifyError({ weird: true }).kind).toBe('unknown');
    expect(classifyError(null).kind).toBe('unknown');
  });

  it('已是 RouteError 时保留分类并补充路由上下文', () => {
    const original = new ForbiddenError('拒绝', { status: 403 });
    const enriched = classifyError(original, { routePath: '/admin', attempt: 2 });
    expect(enriched).toBe(original);
    expect(enriched.kind).toBe('forbidden');
    expect(enriched.routePath).toBe('/admin');
    expect(enriched.attempt).toBe(2);
  });

  it('显式类型化错误保持各自类别', () => {
    expect(new ModuleLoadError('boom').kind).toBe('module-load');
    expect(new ResourceNotFoundError('missing').kind).toBe('not-found');
    expect(new RouteError({ kind: 'unknown', message: 'x' }).name).toBe('RouteError');
  });

  it('extractStatusCode 支持数字、字符串与 cause 链', () => {
    expect(extractStatusCode({ status: 404 })).toBe(404);
    expect(extractStatusCode({ code: '403' })).toBe(403);
    expect(extractStatusCode({ cause: { statusCode: 500 } })).toBe(500);
    expect(extractStatusCode({ status: 999 })).toBeUndefined();
    expect(extractStatusCode(null)).toBeUndefined();
  });
});
