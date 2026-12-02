import { currentProfile } from './network'

/**
 * 加载并「延迟解码」一张图片：
 * 1. 用离屏 Image 发起请求，不触碰布局；
 * 2. 等待 load 后调用 decode()，把解码移出关键渲染路径；
 * 3. 解码完成后才允许调用方把 src 挂到可见 <img> 上，避免解码卡顿与闪烁。
 *
 * 本地演示时会按当前模拟网络配置注入延迟与随机失败。
 */
export async function loadAndDecode(src: string, simulate = true): Promise<string> {
  if (simulate) {
    const { latencyMs, failureRate } = currentProfile()
    if (latencyMs > 0) {
      await new Promise((r) => setTimeout(r, latencyMs))
    }
    if (failureRate > 0 && Math.random() < failureRate) {
      throw new Error(`simulated network failure: ${src}`)
    }
  }
  const img = new Image()
  img.decoding = 'async'
  img.src = src
  await new Promise<void>((resolve, reject) => {
    img.onload = () => resolve()
    img.onerror = () => reject(new Error(`failed to load: ${src}`))
  })
  if (typeof img.decode === 'function') {
    try {
      await img.decode()
    } catch {
      // 某些浏览器对已缓存资源 decode 会拒绝，load 已成功即可忽略
    }
  }
  return src
}
