const PREFIX = 'pager-lab'

export const STORAGE_KEYS = {
  records: `${PREFIX}:records:v1`,
  selection: `${PREFIX}:selection:v1`,
  state: `${PREFIX}:state:v1`,
} as const

export function readJSON<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    if (raw == null) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJSON(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch (err) {
    console.warn('localStorage 写入失败', err)
  }
}

export function storageBytesUsed(): number {
  let total = 0
  for (const key of Object.values(STORAGE_KEYS)) {
    const raw = localStorage.getItem(key)
    if (raw != null) total += new Blob([raw]).size
  }
  return total
}
