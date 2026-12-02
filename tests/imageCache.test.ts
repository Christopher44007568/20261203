import { beforeEach, describe, expect, it } from 'vitest'
import { cacheSize, clearLoaded, getLoaded, setLoaded } from '../src/core/imageCache'

describe('imageCache', () => {
  beforeEach(() => clearLoaded())

  it('写入后可读取，避免重复加载', () => {
    const c = { src: '/a.svg', width: 960, height: 640 }
    expect(getLoaded('img-1')).toBeNull()
    setLoaded('img-1', c)
    expect(getLoaded('img-1')).toBe(c)
    expect(cacheSize()).toBe(1)
  })

  it('按 id 隔离，可单独清除', () => {
    setLoaded('a', { src: '/a.svg', width: 1, height: 1 })
    setLoaded('b', { src: '/b.svg', width: 1, height: 1 })
    clearLoaded('a')
    expect(getLoaded('a')).toBeNull()
    expect(getLoaded('b')).not.toBeNull()
  })
})
