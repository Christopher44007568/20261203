// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { createApp, type App } from 'vue'
import AppComponent from '../src/App.vue'
import { setLatencyProfile } from '../src/api/simulator'

async function waitFor(predicate: () => boolean, timeout = 9000, interval = 30): Promise<void> {
  const started = Date.now()
  while (Date.now() - started < timeout) {
    if (predicate()) return
    await new Promise((resolve) => setTimeout(resolve, interval))
  }
  throw new Error('waitFor 超时：条件始终未满足')
}

function clickByText(root: ParentNode, text: string): HTMLButtonElement {
  const button = [...root.querySelectorAll('button')].find((candidate) =>
    candidate.textContent?.includes(text),
  ) as HTMLButtonElement | undefined
  if (!button) throw new Error(`未找到文本包含「${text}」的按钮`)
  button.click()
  return button
}

interface MountedApp {
  container: HTMLDivElement
  app: App
}

function mountApp(): MountedApp {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const app = createApp(AppComponent)
  app.mount(container)
  return { container, app }
}

afterEach(() => {
  document.body.innerHTML = ''
})

describe('App 全链路冒烟（jsdom + 真实模拟器）', () => {
  it('三个区域自动加载、自检通过、极速切换产生取消与拦截事件', async () => {
    // 高延迟档位下，110ms 间隔的极速切换会稳定产生密集的取消 / 过期拦截
    setLatencyProfile('slow')
    const { container, app } = mountApp()
    try {
      await waitFor(() => container.querySelectorAll('.chart-bar').length === 7)
      await waitFor(
        () => container.querySelectorAll('.query-card .status-badge.is-success').length === 3,
      )
      expect(container.querySelectorAll('.result-item').length).toBeGreaterThan(20)
      await waitFor(() => container.textContent?.includes('6/6 通过') ?? false)
      expect(container.querySelector('.console-log')?.textContent).toContain('已写入')

      const startLinesBefore = container.querySelectorAll('.log-line.type-run-start').length
      clickByText(container, '极速切换演示')
      await waitFor(
        () => container.querySelectorAll('.log-line.type-run-start').length > startLinesBefore + 8,
        6000,
      )
      await waitFor(
        () =>
          [...container.querySelectorAll('.query-card .status-badge')].every((badge) =>
            badge.classList.contains('is-success'),
          ),
        12000,
      )
      await waitFor(() => container.querySelectorAll('.log-line.type-run-stale').length > 0, 6000)
      const logText = container.querySelector('.console-log')?.textContent ?? ''
      expect(logText).toMatch(/已拦截|被丢弃/)
      expect(container.querySelectorAll('.log-line.type-run-cancel').length).toBeGreaterThan(0)
      const staleChip = [...container.querySelectorAll('.stat-chip')].find((chip) =>
        chip.textContent?.includes('过期拦截'),
      )
      const staleValue = Number(staleChip?.querySelector('.stat-value')?.textContent ?? '0')
      expect(staleValue).toBeGreaterThan(0)
      expect(container.querySelector('.epoch-row')?.textContent).toContain('世代')
      expect(logText).toMatch(/上一代|世代/)
    } finally {
      app.unmount()
    }
  }, 25000)

  it('故障注入期间失败不覆盖旧数据，关闭故障后手动重试恢复', async () => {
    setLatencyProfile('fast')
    const { container, app } = mountApp()
    try {
      await waitFor(
        () => container.querySelectorAll('.query-card .status-badge.is-success').length === 3,
      )
      const productsCard = container.querySelectorAll('.query-card')[0] as HTMLElement
      expect(productsCard.querySelectorAll('.result-item').length).toBe(27)

      const checkbox = container.querySelector('input[type="checkbox"]') as HTMLInputElement
      checkbox.checked = true
      checkbox.dispatchEvent(new Event('change', { bubbles: true }))

      const footerRetry = productsCard.querySelector('.query-footer button:last-child') as HTMLButtonElement
      footerRetry.click()

      await waitFor(
        () => productsCard.querySelector('.status-badge')?.classList.contains('is-error') ?? false,
        8000,
      )
      expect(productsCard.querySelectorAll('.result-item').length).toBe(27)
      expect(productsCard.textContent).toContain('本次刷新失败')

      checkbox.checked = false
      checkbox.dispatchEvent(new Event('change', { bubbles: true }))
      ;(productsCard.querySelector('.query-footer button:last-child') as HTMLButtonElement).click()

      await waitFor(
        () => productsCard.querySelector('.status-badge')?.classList.contains('is-success') ?? false,
        8000,
      )
      expect(productsCard.querySelectorAll('.result-item').length).toBe(27)
      expect(productsCard.querySelector('.error-strip')).toBeNull()
    } finally {
      app.unmount()
    }
  }, 20000)

  it('模拟页面隐藏/恢复：暂停横幅出现，恢复后三组重新加载成功', async () => {
    setLatencyProfile('fast')
    const { container, app } = mountApp()
    try {
      await waitFor(
        () => container.querySelectorAll('.query-card .status-badge.is-success').length === 3,
      )
      clickByText(container, '模拟隐藏')
      await waitFor(() => container.textContent?.includes('页面隐藏中') ?? false, 3000)
      await waitFor(() => container.textContent?.includes('页面前台') ?? false, 9000)
      await waitFor(
        () => container.querySelectorAll('.query-card .status-badge.is-success').length === 3,
        8000,
      )
      const logText = container.querySelector('.console-log')?.textContent ?? ''
      expect(logText).toContain('页面隐藏')
      expect(logText).toContain('页面恢复')
    } finally {
      app.unmount()
    }
  }, 25000)
})
