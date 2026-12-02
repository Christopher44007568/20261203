import type { AnchorSnapshot } from '../anchor/types.js';

const SNAPSHOT_KEY = 'scroll-anchor:snapshot:v1';

export function saveSnapshot(snapshot: AnchorSnapshot): void {
  try {
    sessionStorage.setItem(SNAPSHOT_KEY, JSON.stringify(snapshot));
  } catch {
    // 忽略隐私模式下的写入失败
  }
}

export function loadSnapshot(): AnchorSnapshot | null {
  try {
    const raw = sessionStorage.getItem(SNAPSHOT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as AnchorSnapshot;
    if (
      typeof parsed.index === 'number' &&
      typeof parsed.offsetFromViewportTop === 'number'
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function clearSnapshot(): void {
  try {
    sessionStorage.removeItem(SNAPSHOT_KEY);
  } catch {
    // 忽略
  }
}
