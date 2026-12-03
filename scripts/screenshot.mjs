import { chromium } from 'playwright-core';

const executable = '/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const browser = await chromium.launch({ executablePath: executable });
const page = await browser.newPage({ viewport: { width: 1400, height: 1000 } });
await page.goto('http://localhost:5321/', { waitUntil: 'networkidle' });

await page.screenshot({ path: 'artifacts/01-initial.png', fullPage: true });

await page.keyboard.press('Enter');
await page.keyboard.press('Enter');
await page.screenshot({ path: 'artifacts/02-three-conditions.png', fullPage: true });

const rows = page.locator('.condition-row');
await rows.nth(1).focus();
await page.keyboard.press('Control+ArrowRight');
await page.screenshot({ path: 'artifacts/03-nested.png', fullPage: true });

const errors = [];
page.on('pageerror', (error) => errors.push(String(error)));
await page.keyboard.press('Control+ArrowUp');
await page.keyboard.press('Control+ArrowLeft');
await page.screenshot({ path: 'artifacts/04-moved.png', fullPage: true });

console.log('pageerrors:', errors);
await browser.close();
