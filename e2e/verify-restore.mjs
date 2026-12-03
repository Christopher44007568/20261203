import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5217'
const results = []
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail })
  console.log(`${condition ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`)
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })

// 1. 写入 UI 状态：页大小 20、关键词、未知总数模式
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
await page.locator('.size-select').selectOption('20')
await page.waitForTimeout(400)
await page.locator('input[type="search"]').fill('巡检')
await page.waitForTimeout(500)
await page.getByRole('button', { name: '未知总数模式' }).click()
await page.waitForTimeout(400)

const cached = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('pager-lab:state:v1') ?? '{}'),
)
check('缓存写入页大小 20', cached.pageSize === 20)
check('缓存写入关键词', cached.filters?.q === '巡检')
check('缓存写入未知模式', cached.totalMode === 'unknown')

// 2. 打开不带任何参数的地址，状态应从缓存恢复
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
const restoredUrl = new URL(page.url())
check('无参数访问后 URL 反映缓存页大小 s=20', restoredUrl.searchParams.get('s') === '20', page.url())
check('无参数访问后 URL 反映缓存关键词 q=巡检', restoredUrl.searchParams.get('q') === '巡检')
check('无参数访问后 URL 反映缓存模式 m=unknown', restoredUrl.searchParams.get('m') === 'unknown')
check(
  '搜索框回显缓存关键词',
  (await page.locator('input[type="search"]').inputValue()) === '巡检',
)
check(
  '未知模式徽标恢复',
  /总数未知/.test((await page.locator('.mode-pill').textContent()) ?? ''),
)

// 3. URL 显式参数优先于缓存：带 s=10 打开应覆盖缓存的 20
await page.goto(`${BASE}?s=10`, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
check(
  'URL 显式 s=10 优先于缓存 s=20（默认值省略出现在 URL）',
  (await page.locator('.record-table tbody tr').count()) === 10,
)
check(
  '未显式给出的关键词仍从缓存恢复',
  new URL(page.url()).searchParams.get('q') === '巡检',
)

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} restore checks passed`)
if (failed.length) process.exit(1)
