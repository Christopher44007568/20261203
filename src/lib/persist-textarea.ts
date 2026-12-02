import type { CommentDraft } from './types';

interface PersistTextareaOptions {
  getDraft: () => CommentDraft;
  onSave: (draft: CommentDraft) => void;
}

/**
 * 托管 textarea 的草稿与选区：
 * - 挂载时恢复文本、光标与选区方向；
 * - 输入 / 选区变化 / 失焦 / 节点销毁前回写 store；
 * - 配合条件渲染（折叠卸载子树）也能在重新展开时完整恢复。
 */
export function persistTextarea(node: HTMLTextAreaElement, options: PersistTextareaOptions) {
  let current = options.getDraft();

  const restore = () => {
    const draft = options.getDraft();
    node.value = draft.text;
    const max = draft.text.length;
    const start = Math.min(draft.selectionStart, max);
    const end = Math.min(draft.selectionEnd, max);
    try {
      node.setSelectionRange(start, end, draft.selectionDirection);
    } catch {
      node.setSelectionRange(start, end);
    }
  };

  const snapshot = (): CommentDraft => ({
    text: node.value,
    selectionStart: node.selectionStart ?? node.value.length,
    selectionEnd: node.selectionEnd ?? node.value.length,
    selectionDirection: (node.selectionDirection as CommentDraft['selectionDirection']) ?? 'none',
  });

  const save = () => {
    current = snapshot();
    options.onSave(current);
  };

  const onSelect = () => save();
  const onBlur = () => save();

  restore();
  node.addEventListener('input', save);
  node.addEventListener('keyup', onSelect);
  node.addEventListener('select', onSelect);
  node.addEventListener('blur', onBlur);

  return {
    update(nextOptions: PersistTextareaOptions) {
      options = nextOptions;
      const draft = options.getDraft();
      if (draft.text !== node.value) {
        current = { ...draft };
        restore();
      }
    },
    destroy() {
      save();
      node.removeEventListener('input', save);
      node.removeEventListener('keyup', onSelect);
      node.removeEventListener('select', onSelect);
      node.removeEventListener('blur', onBlur);
    },
  };
}
