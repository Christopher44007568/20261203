/**
 * 全局“正在编辑”标记。
 * 页面存在未保存输入时置为 true，更新流程据此禁止强制刷新。
 */
type Listener = (editing: boolean) => void;

let editing = false;
const listeners = new Set<Listener>();

export function setEditing(next: boolean): void {
  if (editing === next) return;
  editing = next;
  listeners.forEach((listener) => listener(editing));
}

export function isEditing(): boolean {
  return editing;
}

export function subscribeEditing(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}
