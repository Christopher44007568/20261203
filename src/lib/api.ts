import type { DraftForm, FieldErrors, TaskRecord } from './types';

export class ValidationError extends Error {
  fieldErrors: FieldErrors;
  constructor(fieldErrors: FieldErrors) {
    super('字段校验失败');
    this.name = 'ValidationError';
    this.fieldErrors = fieldErrors;
  }
}

export function validateDraft(draft: DraftForm): FieldErrors {
  const errors: FieldErrors = {};
  const title = draft.title.trim();
  if (!title) {
    errors.title = '标题不能为空';
  } else if (title.length > 40) {
    errors.title = '标题不能超过 40 个字符';
  }
  const owner = draft.owner.trim();
  if (!owner) {
    errors.owner = '负责人不能为空';
  }
  if (!Number.isFinite(draft.progress)) {
    errors.progress = '进度必须是数字';
  } else if (draft.progress < 0 || draft.progress > 100) {
    errors.progress = '进度需在 0–100 之间';
  }
  if (draft.notes.length > 200) {
    errors.notes = '备注不能超过 200 个字符';
  }
  return errors;
}

const NETWORK_DELAY = 350;

/**
 * 模拟后端保存：
 * - 标题包含 "fail" 时返回服务端字段错误（演示保存失败后字段保持编辑态）；
 * - 偶发网络错误，携带可展示的具体信息。
 */
export async function saveRecord(
  record: TaskRecord,
  draft: DraftForm,
  failRoll = Math.random(),
): Promise<TaskRecord> {
  await new Promise((resolve) => setTimeout(resolve, NETWORK_DELAY));

  const fieldErrors = validateDraft(draft);
  if (Object.keys(fieldErrors).length > 0) {
    throw new ValidationError(fieldErrors);
  }
  if (/fail/i.test(draft.title)) {
    throw new ValidationError({ title: `服务端拒绝：「${draft.title}」包含保留关键字 fail` });
  }
  if (failRoll < 0.08) {
    throw new Error('网络异常（HTTP 503）：服务暂时不可用，请稍后重试');
  }

  return {
    ...record,
    title: draft.title.trim(),
    owner: draft.owner.trim(),
    priority: draft.priority,
    progress: Math.round(draft.progress),
    notes: draft.notes,
  };
}
