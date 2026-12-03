import assert from 'node:assert/strict'
import { chromium } from 'playwright'

const baseUrl = process.env.BASE_URL ?? 'http://127.0.0.1:4173'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 820 } })
const consoleErrors = []

page.on('console', (message) => {
  if (message.type() === 'error') consoleErrors.push(message.text())
})
page.on('pageerror', (error) => consoleErrors.push(error.message))

const activeElement = () =>
  page.evaluate(() => ({
    id: document.activeElement?.id ?? '',
    tag: document.activeElement?.tagName ?? '',
    text: document.activeElement?.textContent?.trim().slice(0, 40) ?? '',
  }))

await page.goto(`${baseUrl}/stories/8`)
await page.waitForSelector('[data-page-heading]')
await page.waitForTimeout(250)

const firstFocus = await activeElement()
assert.equal(firstFocus.tag, 'H1', 'direct entry should focus the page heading')

await page.goto(`${baseUrl}/stories`)
await page.waitForSelector('[data-page-heading]')
await page.waitForTimeout(200)

await page.evaluate(() => {
  const target = document.getElementById('story-12')
  if (!target) throw new Error('story-12 was not rendered')
  window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - 22)
})
await page.waitForTimeout(220)

const beforeNavigation = await page.evaluate(() => {
  const anchors = [...document.querySelectorAll('[data-scroll-anchor][id]')]
  const anchor = anchors
    .map((element) => ({ id: element.id, top: element.getBoundingClientRect().top }))
    .filter((item) => item.top >= 0 && item.top < window.innerHeight)
    .sort((a, b) => a.top - b.top)[0]
  return { anchor, scrollY: window.scrollY }
})

await page.evaluate(() => document.getElementById('story-link-12')?.click())
await page.waitForURL('**/stories/12')
await page.waitForTimeout(300)

const detailFocus = await activeElement()
assert.equal(detailFocus.tag, 'H1', 'in-app navigation should focus the detail heading')

await page.goBack()
await page.waitForURL('**/stories')
await page.waitForTimeout(1_650)

const restored = await page.evaluate((anchorId) => {
  const anchor = document.getElementById(anchorId)
  return {
    activeId: document.activeElement?.id ?? '',
    activeTag: document.activeElement?.tagName ?? '',
    anchorTop: anchor?.getBoundingClientRect().top ?? null,
    digestPresent: !!document.querySelector('[data-async-content]'),
    scrollY: window.scrollY,
  }
}, beforeNavigation.anchor?.id)

assert.ok(restored.scrollY > 0, 'browser back should restore a non-zero scroll position')
assert.equal(
  restored.activeId,
  'story-link-12',
  'browser back should restore the triggering link focus',
)
assert.ok(restored.digestPresent, 'async content should have been inserted after restore')
assert.ok(restored.anchorTop !== null, 'the saved anchor should still exist')
assert.ok(
  Math.abs(restored.anchorTop - beforeNavigation.anchor.top) <= 2,
  `anchor drifted from ${beforeNavigation.anchor.top} to ${restored.anchorTop}`,
)

await page.locator('.primary-nav a[href="/system"]').click()
await page.waitForURL('**/system')
await page.waitForTimeout(180)
const systemFocus = await activeElement()
assert.equal(systemFocus.tag, 'H1', 'in-app push should focus the new page heading')

await page.goBack()
await page.waitForURL('**/stories')
await page.waitForTimeout(180)
await page.locator('.filter-row button', { hasText: '设计' }).click()
await page.waitForTimeout(120)
assert.equal(
  await page.locator('.filter-row button', { hasText: '设计' }).getAttribute('aria-pressed'),
  'true',
  'the selected filter should be applied',
)

await page.locator('#story-link-14').click()
await page.waitForURL('**/stories/14')
await page.waitForTimeout(180)
await page.goBack()
await page.waitForURL('**/stories')
await page.waitForTimeout(250)
assert.equal(
  await page.locator('.filter-row button', { hasText: '设计' }).getAttribute('aria-pressed'),
  'true',
  'the selected filter should survive browser back',
)

await page.goto(`${baseUrl}/stories/1`)
await page.waitForSelector('#story-section-shift')
await page.evaluate(() => {
  const target = document.getElementById('story-section-shift')
  window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY - 30)
})
await page.waitForTimeout(220)
await page.evaluate(() => document.getElementById('related-story-3')?.click())
await page.waitForURL('**/stories/3')
await page.waitForTimeout(180)
await page.goBack()
await page.waitForURL('**/stories/1')
await page.waitForTimeout(300)
assert.equal(
  await page.evaluate(() => document.activeElement?.id),
  'related-story-3',
  'detail-to-detail back should restore the related story focus',
)
assert.ok(
  await page.evaluate(
    () => document.getElementById('story-section-shift')?.getBoundingClientRect().top ?? -999,
  ) < 100,
  'detail scroll should return near the saved section',
)

await page.screenshot({ path: 'artifacts/stories-restored.png', fullPage: false })
await page.goto(`${baseUrl}/`)
await page.waitForTimeout(350)
await page.screenshot({ path: 'artifacts/home-desktop.png', fullPage: false })
await page.goto(`${baseUrl}/stories/4`)
await page.waitForTimeout(350)
await page.screenshot({ path: 'artifacts/story-detail.png', fullPage: false })

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 1,
})
await mobile.goto(`${baseUrl}/stories`)
await mobile.waitForTimeout(1_400)
await mobile.screenshot({ path: 'artifacts/stories-mobile.png', fullPage: false })
const mobileOverflow = await mobile.evaluate(
  () => document.documentElement.scrollWidth - window.innerWidth,
)
assert.ok(mobileOverflow <= 1, `mobile layout overflowed by ${mobileOverflow}px`)

assert.deepEqual(consoleErrors, [], `browser errors: ${consoleErrors.join('\n')}`)

console.log(
  JSON.stringify(
    {
      firstFocus,
      detailFocus,
      systemFocus,
      beforeNavigation,
      restored,
      mobileOverflow,
      consoleErrors,
    },
    null,
    2,
  ),
)

await browser.close()
