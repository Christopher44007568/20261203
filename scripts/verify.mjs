import { chromium } from 'playwright-core';

const executable = '/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: executable });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
await page.goto('http://localhost:5321/', { waitUntil: 'networkidle' });

// 条件 1：部门 = 工程部
await page.locator('.condition-row').nth(0).locator('select').nth(0).selectOption('department');
await page.locator('.condition-row').nth(0).locator('select').nth(2).selectOption('工程部');

// 新增条件 2 并设置：年龄 > 30
await page.keyboard.press('Enter');
await page.locator('.condition-row').nth(1).locator('select').nth(0).selectOption('age');
await page.locator('.condition-row').nth(1).locator('select').nth(1).selectOption('gt');
await page.locator('.condition-row').nth(1).locator('input').fill('30');

const stats = await page.locator('.stat-value').allInnerTexts();
console.log('stats(AND 工程部 年龄>30):', stats);

// 切换为 OR
await page.locator('.combinator button', { hasText: 'OR' }).click();
const statsOr = await page.locator('.stat-value').allInnerTexts();
console.log('stats(OR):', statsOr);

// 嵌套：把年龄条件包进新分组，分组内再加 在职为假
await page.locator('.condition-row').nth(1).focus();
await page.keyboard.press('Control+ArrowRight');
const nestedGroup = page.locator('.rule-group').nth(1);
await nestedGroup.locator('.group-toolbar button', { hasText: '+ 条件' }).click();
const rows = page.locator('.condition-row');
await rows.nth(1).locator('select').nth(0).selectOption('active');
await nestedGroup.locator('.combinator button', { hasText: 'OR' }).click();
await page.screenshot({ path: 'artifacts/05-filled-nested.png', fullPage: true });
const statsNested = await page.locator('.stat-value').allInnerTexts();
console.log('stats(工程部 AND (年龄>30 OR 离职)):', statsNested);
const matchedNames = await page.locator('.matched-table tbody tr td:nth-child(1)').allInnerTexts();
console.log('matched:', matchedNames);

// 新增一条条件但留空，验证无效规则计数
await nestedGroup.locator('.group-toolbar button', { hasText: '+ 条件' }).click();
const moreRows = page.locator('.condition-row');
await moreRows.nth(2).locator('select').nth(0).selectOption('salary');
await moreRows.nth(2).locator('select').nth(1).selectOption('gt');
await moreRows.nth(2).locator('input').fill('');
const invalidCount = await page.locator('.invalid-list li').count();
console.log('invalid count after bad number:', invalidCount);
await page.screenshot({ path: 'artifacts/06-invalid.png', fullPage: true });

console.log('pageerrors:', errors);
await browser.close();
