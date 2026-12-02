import type { ErrorRecord, MergeRule } from './types';

/** 去掉堆栈中的行列号与查询串，让同一处错误稳定命中同一指纹 */
function normalizeLocation(value?: string): string {
  if (!value) return '';
  return value
    .replace(/[?#].*$/, '')
    .replace(/:\d+:\d+(?=\)|$)/g, '')
    .trim();
}

function normalizeStack(stack?: string): string {
  if (!stack) return '';
  return stack
    .split('\n')
    .map((line) => line.replace(/:\d+:\d+(?=\)|$)/g, '').trim())
    .slice(0, 5)
    .join('\n');
}

/** 内置默认指纹：同类型 + 同消息 + 同出错位置（忽略行列号）即合并 */
export function defaultFingerprint(record: Pick<
  ErrorRecord,
  'type' | 'message' | 'filename' | 'stack' | 'resourceUrl' | 'tagName'
>): string {
  const location = normalizeLocation(record.filename);
  const stack = normalizeStack(record.stack);
  const resource = normalizeLocation(record.resourceUrl);
  return [
    record.type,
    record.message,
    record.tagName ?? '',
    resource,
    location,
    stack
  ].join('|');
}

/** 依次应用自定义规则，未命中时回退默认指纹 */
export function resolveFingerprint(record: ErrorRecord, rules: MergeRule[]): {
  fingerprint: string;
  ruleName: string;
} {
  for (const rule of rules) {
    try {
      if (rule.test(record)) {
        return { fingerprint: rule.fingerprint(record), ruleName: rule.name };
      }
    } catch {
      // 规则自身报错时视为未命中，避免影响采集
    }
  }
  return { fingerprint: defaultFingerprint(record), ruleName: 'default' };
}

let counter = 0;

/** 生成记录唯一 ID */
export function createId(): string {
  counter = (counter + 1) % Number.MAX_SAFE_INTEGER;
  return `${Date.now().toString(36)}-${counter.toString(36)}`;
}
