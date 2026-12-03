import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'

const BASE = 'http://127.0.0.1:5217'
const SHOTS = new URL('../artifacts/local/', import.meta.url).pathname
mkdirSync(SHOTS, { recursive: true })

const results = []
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail })
  console.log(`${condition ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`)
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
const errors = []
page.on('pageerror', (err) => errors.push(String(err)))
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text())
})

async function text(sel) {
  return (await page.locator(sel).first().textContent()) ?? ''
}

// 1. 初始加载与本地数据
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
const rowCount = await page.locator('.record-table tbody tr').count()
check('初始按每页 10 条渲染', rowCount === 10, `${rowCount} 行`)
const summary = await text('.pagination-summary')
check('精确总数显示 248 条与 25 页', /共\s*248\s*条/.test(summary) && /25\s*页/.test(summary), summary.trim())
const storedRecords = await page.evaluate(() => localStorage.getItem('pager-lab:records:v1'))
check('样例数据写入 localStorage', storedRecords != null && JSON.parse(storedRecords).length === 248)
await page.screenshot({ path: `${SHOTS}01-desktop-initial.png` })

// 2. 翻页与 URL 联动 / 历史栈
await page.getByRole('button', { name: '下一页 ›' }).click()
await page.waitForTimeout(400)
check('翻页后 URL 写入 p=2', new URL(page.url()).searchParams.get('p') === '2', page.url())
const activePage = await page.locator('.page-num.active').textContent()
check('当前页码高亮为 2', activePage?.trim() === '2')
await page.goBack()
await page.waitForTimeout(400)
check('浏览器后退恢复第 1 页', new URL(page.url()).searchParams.get('p') === null)
check(
  '后退后高亮恢复为 1',
  (await page.locator('.page-num.active').textContent())?.trim() === '1',
)

// 3. 跳转越界 -> 钳制到最后有效页 + 焦点恢复
await page.locator('#jump-input').fill('99')
await page.locator('form.jump-field .jump-btn').click()
await page.waitForTimeout(600)
const afterJumpUrl = new URL(page.url()).searchParams.get('p')
check('越界跳转被钳制到第 25 页', afterJumpUrl === '25', `p=${afterJumpUrl}`)
const clampToast = await page.locator('.toast').first().textContent()
check('出现页码失效 Toast', /第 99 页已失效/.test(clampToast ?? ''), clampToast?.trim() ?? '')
const focusedText = await page.evaluate(() => document.activeElement?.textContent?.trim())
check('焦点移回最后有效页码按钮(25)', focusedText === '25', `focus=${focusedText}`)
await page.screenshot({ path: `${SHOTS}02-clamp-focus.png` })

// 4. 跨页选择保留
await page.goto(`${BASE}?p=4`, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
await page.locator('.record-table tbody tr').nth(0).locator('.checkbox').click()
await page.locator('.record-table tbody tr').nth(2).locator('.checkbox').click()
await page.waitForTimeout(200)
const selPersisted = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('pager-lab:state:v1') ?? '{}').selection,
)
check('选择以 id 集合持久化', Array.isArray(selPersisted) && selPersisted.length === 2)
await page.getByRole('button', { name: '下一页 ›' }).click()
await page.waitForTimeout(400)
check('翻页后选择坞仍显示 2 项', /2\s*项已跨页保留/.test(await text('.dock-count')))
await page.screenshot({ path: `${SHOTS}03-selection-dock.png` })

// 5. 刷新恢复整组状态（URL + localStorage）
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
check('刷新后 URL 页码保留', new URL(page.url()).searchParams.get('p') === '5')
check(
  '刷新后选择集合恢复',
  (await page.evaluate(() => JSON.parse(localStorage.getItem('pager-lab:state:v1') ?? '{}').selection))
    .length === 2,
)
check('刷新后选择坞仍在', await page.locator('.dock').count() === 1)

// 6. 模拟结果缩减 -> 页码越界自动钳制 + Toast
// 先恢复完整样例并跳到一个缩减后必然越界的页码（第 20 页）。
await page.getByRole('button', { name: '恢复初始样例数据' }).click()
await page.waitForTimeout(500)
await page.goto(`${BASE}?p=20&s=10`, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
await page.getByRole('button', { name: /模拟结果缩减/ }).click()
await page.waitForTimeout(700)
const shrunkSummary = await text('.pagination-summary')
check('缩减后总数约为 112 条(45%)', /共\s*11[0-9]\s*条/.test(shrunkSummary), shrunkSummary.trim())
const shrunkPage = new URL(page.url()).searchParams.get('p')
check('越界第 20 页被回收到最后有效页(12)', shrunkPage === '12', `p=${shrunkPage}`)
check(
  '缩减 Toast 提示回到最后有效页',
  /页面与焦点回到最后有效/.test((await page.locator('.toast').allTextContents()).join(' ')),
)
const shrunkFocus = await page.evaluate(() => document.activeElement?.textContent?.trim())
check('缩减后焦点回到第 12 页按钮', shrunkFocus === '12', `focus=${shrunkFocus}`)
await page.screenshot({ path: `${SHOTS}04-shrink-clamp.png` })

// 7. 未知总数模式：hasNext + 越界二分回收
await page.getByRole('button', { name: '未知总数模式' }).click()
await page.waitForTimeout(500)
check(
  '未知模式 URL 写入 m=unknown',
  new URL(page.url()).searchParams.get('m') === 'unknown',
)
check(
  '摘要切换为总数未知表述',
  /总数未知/.test(await text('.mode-pill')),
)
await page.locator('#jump-input').fill('50')
await page.locator('form.jump-field .jump-btn').click()
await page.waitForTimeout(900)
const recovered = new URL(page.url()).searchParams.get('p')
check('未知模式越界后二分回收到有效页', Number(recovered) <= 12 && Number(recovered) >= 1, `p=${recovered}`)
check(
  'Toast 说明空页探测与二分回收',
  /空页探测|二分回收/.test((await page.locator('.toast').first().textContent()) ?? ''),
)
await page.screenshot({ path: `${SHOTS}05-unknown-recover.png` })

// 8. 筛选联动 URL 且自动回第 1 页（恢复完整数据保证有关键词命中）
await page.getByRole('button', { name: '精确总数' }).click()
await page.waitForTimeout(400)
await page.getByRole('button', { name: '恢复初始样例数据' }).click()
await page.waitForTimeout(500)
await page.locator('input[type="search"]').fill('空调')
await page.waitForTimeout(500)
const filterUrl = new URL(page.url())
check('关键词写入 URL q 参数', filterUrl.searchParams.get('q') === '空调')
check('筛选后页码重置为 1', filterUrl.searchParams.get('p') === null)
const filteredRows = await page.locator('.record-table tbody tr').count()
check('筛选结果少于 10 条', filteredRows > 0 && filteredRows <= 10, `${filteredRows} 行`)

// 9. 页大小切换保持可见区间（独立上下文，避免上一步筛选状态经 localStorage 泄漏）
const sizePage = await browser.newPage({ viewport: { width: 1440, height: 960 } })
await sizePage.goto(`${BASE}?p=4&s=10`, { waitUntil: 'networkidle' })
await sizePage.waitForSelector('.record-table tbody tr')
await sizePage.locator('.size-select').selectOption('20')
await sizePage.waitForTimeout(500)
const sizeUrl = new URL(sizePage.url())
check('页大小写入 s=20', sizeUrl.searchParams.get('s') === '20')
check('切换页大小后落在第 2 页(保持可见区间)', sizeUrl.searchParams.get('p') === '2', sizeUrl.search)
check('每页渲染 20 条', (await sizePage.locator('.record-table tbody tr').count()) === 20)
await sizePage.close()

// 10. 移动端折叠分页与卡片视图
const mobile = await browser.newPage({ viewport: { width: 390, height: 844 } })
await mobile.goto(`${BASE}?p=6`, { waitUntil: 'networkidle' })
await mobile.waitForSelector('.record-cards .record-card')
check('移动端渲染卡片列表', (await mobile.locator('.record-cards .record-card').count()) > 0)
check('移动端桌面分页条隐藏', !(await mobile.locator('.pagination-desktop').isVisible()))
check('移动端折叠头可见', await mobile.locator('.mobile-head').isVisible())
check('展开前页码面板折叠', !(await mobile.locator('.mobile-panel').isVisible()))
await mobile.getByRole('button', { name: /展开/ }).click()
await mobile.waitForTimeout(200)
check('点击展开后页码面板出现', await mobile.locator('.mobile-panel').isVisible())
check('移动端面版含跳转输入框', await mobile.locator('#mobile-jump-input').isVisible())
await mobile.screenshot({ path: `${SHOTS}06-mobile-panel.png`, fullPage: false })
await mobile.close()

check('运行期无控制台错误', errors.length === 0, errors.join(' | ').slice(0, 200))

await browser.close()

const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} checks passed`)
if (failed.length) process.exit(1)
