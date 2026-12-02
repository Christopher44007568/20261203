import { chromium } from 'playwright';

const base = 'http://127.0.0.1:5377';
const browser = await chromium.launch();
const page = await browser.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(base, { waitUntil: 'networkidle' });
await page.waitForSelector('json-viewer');
await page.waitForTimeout(500);

const $ = (sel) => page.locator(`json-viewer`).locator(sel);

// 1. initial render
const status = await $('.statusbar').innerText();
console.log('status:', status.replace(/\s+/g, ' ').slice(0, 120));
const rowCount = await $('.row').count();
console.log('rendered rows (virtualized):', rowCount);

// 2. expand root children to expose users array
await page.locator('json-viewer .row .toggle').nth(2).click(); // expand "users"? root's children
await page.waitForTimeout(200);

// 3. deep search + focus positioning
await $('input[type=text]').first().fill('user_2500');
await page.waitForTimeout(300);
const matchInfo = await $('.match-info').innerText();
console.log('match info:', matchInfo);
const scrollAfterSearch = await page.evaluate(() => {
  const vp = document.querySelector('json-viewer').shadowRoot.querySelector('.viewport');
  return vp.scrollTop;
});
console.log('scrollTop after deep search > 0:', scrollAfterSearch > 0, `(${Math.round(scrollAfterSearch)}px)`);
const currentVisible = await page.evaluate(() => {
  const sr = document.querySelector('json-viewer').shadowRoot;
  const vp = sr.querySelector('.viewport');
  const cur = sr.querySelector('.row.current');
  if (!cur) return 'no-current-row';
  const r = cur.getBoundingClientRect(), v = vp.getBoundingClientRect();
  return r.top >= v.top && r.bottom <= v.bottom;
});
console.log('current match row inside viewport:', currentVisible);

// 4. edit a visible primitive without scroll reset
// find a visible string value row and dblclick it
const before = await page.evaluate(() => {
  const sr = document.querySelector('json-viewer').shadowRoot;
  return sr.querySelector('.viewport').scrollTop;
});
const target = page.locator('json-viewer .row .v-string').first();
await target.dblclick();
await page.waitForTimeout(100);
const editor = page.locator('json-viewer .editor');
await editor.fill('"edited_value_123"');
await editor.press('Enter');
await page.waitForTimeout(200);
const after = await page.evaluate(() => {
  const sr = document.querySelector('json-viewer').shadowRoot;
  return sr.querySelector('.viewport').scrollTop;
});
console.log('scroll preserved after edit:', before === after, `(${Math.round(before)} -> ${Math.round(after)})`);
const edited = await page.locator('json-viewer .row', { hasText: 'edited_value_123' }).count();
console.log('edited value rendered:', edited > 0);

// 5. type filter: only numbers
await page.locator('json-viewer .filters label', { hasText: '字符串' }).click();
await page.locator('json-viewer .filters label', { hasText: '对象' }).click();
await page.locator('json-viewer .filters label', { hasText: '数组' }).click();
await page.locator('json-viewer .filters label', { hasText: '布尔' }).click();
await page.locator('json-viewer .filters label', { hasText: 'null' }).click();
await $('input[type=text]').first().fill('10000');
await page.waitForTimeout(300);
console.log('number-only matches:', await $('.match-info').innerText());

// 6. path search
await page.locator('json-viewer .filters label', { hasText: '字符串' }).click();
await $('input[type=text]').first().fill('$.users[2999].address.geo.lng');
await page.waitForTimeout(300);
console.log('path search match:', await $('.match-info').innerText());
const pathScroll = await page.evaluate(() => {
  const sr = document.querySelector('json-viewer').shadowRoot;
  const cur = sr.querySelector('.row.current');
  return cur ? cur.textContent.trim() : 'none';
});
console.log('focused row content:', pathScroll.slice(0, 60));

// 7. copy path button
await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
await page.locator('json-viewer .row.current').hover();
await page.locator('json-viewer .row.current button', { hasText: '复制路径' }).click();
await page.waitForTimeout(200);
const clip = await page.evaluate(() => navigator.clipboard.readText());
console.log('clipboard path:', clip);

console.log('page errors:', errors.length ? errors : 'none');
await browser.close();
