import { describe, expect, it } from 'vitest'
import {
  isNetworkAllowed,
  resolveCandidate,
  satisfiesLoaded,
  selectCandidate,
} from '../src/core/selectCandidate'
import type { ImageCandidate, LoadContext } from '../src/core/types'

const candidates: ImageCandidate[] = [
  { src: '/img-480.svg', width: 480, height: 320 },
  { src: '/img-960.svg', width: 960, height: 640 },
  { src: '/img-1600.svg', width: 1600, height: 1067, minNetwork: '3g' },
]

function ctx(overrides: Partial<LoadContext> = {}): LoadContext {
  return { layoutWidth: 300, devicePixelRatio: 1, network: 'wifi', ...overrides }
}

describe('isNetworkAllowed', () => {
  it('无 minNetwork 的资源任何网络可用', () => {
    expect(isNetworkAllowed(candidates[0], 'offline')).toBe(true)
  })
  it('有 minNetwork 的资源需达到对应档位', () => {
    expect(isNetworkAllowed(candidates[2], '2g')).toBe(false)
    expect(isNetworkAllowed(candidates[2], '3g')).toBe(true)
    expect(isNetworkAllowed(candidates[2], 'wifi')).toBe(true)
  })
})

describe('selectCandidate', () => {
  it('选择满足清晰度的最小资源', () => {
    expect(selectCandidate(candidates, ctx())!.width).toBe(480)
    expect(selectCandidate(candidates, ctx({ layoutWidth: 500 }))!.width).toBe(960)
  })
  it('考虑设备像素比', () => {
    expect(selectCandidate(candidates, ctx({ devicePixelRatio: 2 }))!.width).toBe(960)
  })
  it('网络不足时跳过受限资源', () => {
    const c = selectCandidate(candidates, ctx({ layoutWidth: 1200, network: '2g' }))
    expect(c!.width).toBe(960)
  })
  it('所有资源都不满足清晰度时选最大可用资源', () => {
    const c = selectCandidate(candidates, ctx({ layoutWidth: 4000, network: '2g' }))
    expect(c!.width).toBe(960)
  })
  it('候选为空时返回 null', () => {
    expect(selectCandidate([], ctx())).toBeNull()
  })
})

describe('resolveCandidate（切换网络/视口不重复加载）', () => {
  it('已加载资源满足条件时保留，不重新选择', () => {
    const loaded = candidates[1]
    expect(resolveCandidate(candidates, ctx({ layoutWidth: 500 }), loaded)).toBe(loaded)
  })
  it('网络降级后已加载资源仍保留', () => {
    const loaded = candidates[2]
    expect(resolveCandidate(candidates, ctx({ network: 'slow-2g' }), loaded)).toBe(loaded)
  })
  it('视口变大超出已加载宽度时升级资源', () => {
    const loaded = candidates[0]
    const next = resolveCandidate(candidates, ctx({ layoutWidth: 700 }), loaded)
    expect(next!.width).toBe(960)
  })
  it('视口缩小不降级、不重复加载', () => {
    const loaded = candidates[1]
    expect(resolveCandidate(candidates, ctx({ layoutWidth: 100 }), loaded)).toBe(loaded)
  })
  it('无已加载资源时按条件新选', () => {
    expect(resolveCandidate(candidates, ctx(), null)!.width).toBe(480)
  })
})

describe('satisfiesLoaded', () => {
  it('宽度达标即满足，与网络无关', () => {
    expect(satisfiesLoaded(candidates[2], ctx({ network: 'offline' }))).toBe(true)
    expect(satisfiesLoaded(candidates[0], ctx({ layoutWidth: 700 }))).toBe(false)
  })
})
