import type { ImageCandidate } from './types'

/**
 * 已加载资源缓存：key 为图片实例 id（由调用方保证同一逻辑图片稳定），
 * value 为已成功解码的候选资源。用于在网络 / 视口抖动时复用结果，
 * 避免重复发起加载。
 */
const loadedCache = new Map<string, ImageCandidate>()

export function getLoaded(id: string): ImageCandidate | null {
  return loadedCache.get(id) ?? null
}

export function setLoaded(id: string, candidate: ImageCandidate): void {
  loadedCache.set(id, candidate)
}

export function clearLoaded(id?: string): void {
  if (id === undefined) loadedCache.clear()
  else loadedCache.delete(id)
}

/** 测试用 */
export function cacheSize(): number {
  return loadedCache.size
}
