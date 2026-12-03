import { chromium } from 'playwright'

const BASE = 'http://127.0.0.1:5217'
const results = []
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail })
  console.log(`${condition ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`)
}

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1440, height: 960 } })
const errors = []
page.on('pageerror', (err) => errors.push(String(err)))

// A. 直接打开深度链接：URL 参数 + localStorage 选择共同恢复
await page.goto(`${BASE}?p=3&s=20&cat=%E5%90%88%E5%90%8C%E5%AE%A1%E6%89%B9&m=unknown`, {
  waitUntil: 'networkidle',
})
await page.waitForSelector('.record-table tbody tr')
check('深度链接页大小恢复为 20', new URL(page.url()).searchParams.get('s') === '20')
check('深度链接分类筛选生效', new URL(page.url()).searchParams.get('cat') === '合同审批')
check('深度链接未知总数模式恢复', new URL(page.url()).searchParams.get('m') === 'unknown')
check('未知模式下不渲染总页数', !(await page.locator('.pagination-summary').textContent()).includes('/'))
const rowsAllContract = await page.evaluate(() =>
  [...document.querySelectorAll('.record-table tbody tr .pill-cat')].every((el) =>
    el.textContent?.includes('合同审批'),
  ),
)
check('本页记录全部属于合同审批分类', rowsAllContract)

// B. 仅看已选：勾选后切换，数据集缩减为已选集合
await page.goto(BASE, { waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
await page.locator('.record-table tbody tr').nth(0).locator('.checkbox').click()
await page.locator('.record-table tbody tr').nth(1).locator('.checkbox').click()
await page.getByRole('button', { name: '仅看已选' }).first().click()
await page.waitForTimeout(500)
const onlyRows = await page.locator('.record-table tbody tr').count()
check('仅看已选后只渲染 2 条已选记录', onlyRows === 2, `${onlyRows} 行`)
check('仅看已选后回到第 1 页', new URL(page.url()).searchParams.get('p') === null)
const persistedOnly = await page.evaluate(() =>
  JSON.parse(localStorage.getItem('pager-lab:state:v1') ?? '{}').onlySelected,
)
check('onlySelected 状态持久化', persistedOnly === true)
await page.reload({ waitUntil: 'networkidle' })
await page.waitForSelector('.record-table tbody tr')
check('刷新后仅看已选视图恢复', (await page.locator('.record-table tbody tr').count()) === 2)
await page.getByRole('button', { name: '查看全部' }).first().click()
await page.waitForTimeout(500)
check('退出仅看已选后恢复 10 条', (await page.locator('.record-table tbody tr').count()) === 10)

// C. 全选本页 + 跨页计数
await page.locator('.record-table thead .checkbox').click()
await page.waitForTimeout(200)
check(
  '表头全选后本页 10 条全部入选',
  /10\s*项已跨页保留/.test((await page.locator('.dock-count').textContent()) ?? ''),
)
await page.locator('.record-table thead .checkbox').click()
await page.waitForTimeout(450)
check(
  '再次点击表头取消本页全选后选择清空、选择坞隐藏',
  (await page.locator('.dock').count()) === 0 &&
    (await page.evaluate(() => {
      const state = JSON.parse(localStorage.getItem('pager-lab:state:v1') ?? '{}')
      return Array.isArray(state.selection) ? state.selection.length : -1
    })) === 0,
)

check('附加场景无控制台错误', errors.length === 0, errors.join(' | ').slice(0, 200))

await browser.close()
const failed = results.filter((r) => !r.ok)
console.log(`\n${results.length - failed.length}/${results.length} extra checks passed`)
if (failed.length) process.exit(1)
