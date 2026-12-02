import { tierRank, type ImageCandidate, type LoadContext } from './types'

/**
 * 判断候选资源在当前网络条件下是否允许加载。
 */
export function isNetworkAllowed(candidate: ImageCandidate, network: LoadContext['network']): boolean {
  if (!candidate.minNetwork) return true
  return tierRank(network) >= tierRank(candidate.minNetwork)
}

/**
 * 判断「已加载」的资源是否仍满足展示条件。
 * 只校验清晰度（宽度 >= 布局宽度 × DPR），不校验网络：
 * 资源已在本地，网络降级不应触发重复加载或布局跳动。
 */
export function satisfiesLoaded(candidate: ImageCandidate, ctx: LoadContext): boolean {
  const required = ctx.layoutWidth * ctx.devicePixelRatio
  return candidate.width >= required
}

/**
 * 从候选集中挑选最优资源：
 * - 先按网络条件过滤；
 * - 在满足清晰度（宽度 >= 需求）的资源里选最小的，节省流量；
 * - 若都不满足清晰度，则选可用的最大宽度资源。
 */
export function selectCandidate(
  candidates: readonly ImageCandidate[],
  ctx: LoadContext,
): ImageCandidate | null {
  const allowed = candidates.filter((c) => isNetworkAllowed(c, ctx.network))
  if (allowed.length === 0) return null
  const required = ctx.layoutWidth * ctx.devicePixelRatio
  const byWidth = [...allowed].sort((a, b) => a.width - b.width)
  const fit = byWidth.find((c) => c.width >= required)
  return fit ?? byWidth[byWidth.length - 1]
}

/**
 * 决定「网络 / 视口变化后」应该使用的资源：
 * 已加载的资源只要仍满足条件就直接保留，避免重复请求与布局跳动；
 * 否则重新挑选。
 */
export function resolveCandidate(
  candidates: readonly ImageCandidate[],
  ctx: LoadContext,
  loaded: ImageCandidate | null,
): ImageCandidate | null {
  if (loaded && satisfiesLoaded(loaded, ctx)) return loaded
  return selectCandidate(candidates, ctx)
}
