import type { SessionSnapshot } from "../types";

const STORAGE_KEY = "batch-session:v1";

/** 读取本地会话缓存；解析失败视为无缓存 */
export function loadSnapshot(): SessionSnapshot | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SessionSnapshot;
    if (parsed.version !== 1 || !Array.isArray(parsed.selectedIds)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveSnapshot(snapshot: SessionSnapshot): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // 存储满 / 隐私模式下静默失败，不影响业务操作
  }
}

/**
 * 清空会话缓存。
 * 只删除 localStorage 中的会话快照，绝不触碰业务数据（mockServer 的 db）。
 */
export function clearSnapshot(): void {
  localStorage.removeItem(STORAGE_KEY);
}
