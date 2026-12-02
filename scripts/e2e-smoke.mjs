import { chromium } from 'playwright';

const baseUrl = process.env.E2E_URL ?? 'http://127.0.0.1:5210/';
const assertions = [];

function check(name, condition, detail = '') {
  assertions.push({ name, ok: Boolean(condition), detail });
}

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await page.goto(baseUrl);
await page.waitForSelector('split-workspace split-divider');

// 1. Initial render: dividers and even-ish distribution.
const dividerCount = await page.locator('#main-workspace > split-divider').count();
check('renders two dividers for three panels', dividerCount === 2);

const initialSizes = await page.evaluate(() =>
  document
    .querySelector('#main-workspace')
    .states.map((state) => Math.round(state.size)),
);
check('three panels receive sizes', initialSizes.length === 3, initialSizes.join(','));

// 2. Accessibility semantics on the separator.
const a11y = await page
  .locator('#main-workspace > split-divider').first()
  .evaluate((el) => ({
    role: el.getAttribute('role'),
    orientation: el.getAttribute('aria-orientation'),
    tabindex: el.tabIndex,
    label: el.getAttribute('aria-label'),
    valueText: el.getAttribute('aria-valuetext'),
  }));
check('separator role and orientation', a11y.role === 'separator' && a11y.orientation === 'horizontal');
check('divider is focusable', a11y.tabindex === 0);
check(
  'aria-label names both adjacent panels',
  a11y.label.includes('资源管理器') && a11y.label.includes('编辑器'),
  a11y.label,
);
check('aria-valuetext reports pixel sizes', /pixels wide/.test(a11y.valueText));

// 3. Keyboard resize.
await page.locator('#main-workspace > split-divider').first().focus();
await page.keyboard.press('ArrowRight');
const afterKey = await page.evaluate(() =>
  Math.round(document.querySelector('#main-workspace').states[0].size),
);
check('arrow key grows leading panel by 16px', afterKey === initialSizes[0] + 16, `${afterKey} vs ${initialSizes[0] + 16}`);

// 4. Pointer drag resize.
const dividerBox = await page.locator('#main-workspace > split-divider').first().boundingBox();
await page.mouse.move(dividerBox.x + 4, dividerBox.y + 50);
await page.mouse.down();
await page.mouse.move(dividerBox.x + 64, dividerBox.y + 50, { steps: 4 });
await page.mouse.up();
const afterDrag = await page.evaluate(() =>
  Math.round(document.querySelector('#main-workspace').states[0].size),
);
check('pointer drag grows leading panel by ~60px', Math.abs(afterDrag - (afterKey + 60)) <= 2, `${afterDrag}`);

// 5. Minimum size clamping via repeated arrow keys.
for (let i = 0; i < 60; i += 1) {
  await page.keyboard.press('ArrowLeft');
}
const clamped = await page.evaluate(() =>
  document.querySelector('#main-workspace').states.map((s) => Math.round(s.size)),
);
check('leading panel clamped at its 180px minimum', clamped[0] === 180, clamped.join(','));
check('trailing panel never below its 240px minimum', clamped[1] >= 240);

// 6. Double-click resets only the adjacent pair.
const freshBox = await page.locator('#main-workspace > split-divider').first().boundingBox();
await page.mouse.dblclick(freshBox.x + 4, freshBox.y + 50);
const afterDbl = await page.evaluate(() =>
  document.querySelector('#main-workspace').states.map((s) => Math.round(s.size)),
);
check('double click evens the adjacent pair', Math.abs(afterDbl[0] - afterDbl[1]) <= 1, afterDbl.join(','));

// 7. Narrow workspace scrolls instead of overlapping.
const narrow = await page.evaluate(() => {
  const workspace = document.querySelector('#narrow-workspace');
  const track = workspace.shadowRoot.querySelector('.track');
  const panels = [...workspace.querySelectorAll('split-panel')].map((panel) =>
    Math.round(panel.getBoundingClientRect().width),
  );
  return {
    hostClientWidth: workspace.clientWidth,
    trackMinWidth: Math.round(parseFloat(getComputedStyle(track).minWidth)),
    hasHorizontalOverflow: workspace.scrollWidth > workspace.clientWidth,
    panels,
  };
});
check('narrow host shows a horizontal scrollbar', narrow.hasHorizontalOverflow, JSON.stringify(narrow));
check('track min width equals 3*180 + 2*8 = 556', narrow.trackMinWidth === 556, String(narrow.trackMinWidth));
check('panels keep minimum width (no overlap)', narrow.panels.every((width) => width >= 179), narrow.panels.join(','));

// 8. Layout persisted to localStorage and survives reload.
const storedBefore = await page.evaluate(() => localStorage.getItem('split-workspace:demo-main'));
check('auto-save wrote layout to localStorage', storedBefore !== null && storedBefore.includes('"version":1'));
await page.reload();
await page.waitForSelector('split-workspace split-divider');
const restored = await page.evaluate(() =>
  Math.round(document.querySelector('#main-workspace').states[0].size),
);
check('saved layout restored after reload', Math.abs(restored - afterDbl[0]) <= 2, `${restored} vs ${afterDbl[0]}`);

// 9. Vertical nested workspace keyboard.
const nestedDivider = page.locator('#nested-workspace > split-divider');
const beforeVertical = await page.evaluate(() =>
  Math.round(document.querySelector('#nested-workspace').states[0].size),
);
await nestedDivider.evaluate((el) =>
  el.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
  ),
);
const afterVertical = await page.evaluate(() =>
  Math.round(document.querySelector('#nested-workspace').states[0].size),
);
check(
  'vertical divider responds to ArrowDown up to the minimum clamp',
  afterVertical === 132 && afterVertical > beforeVertical,
  `before=${beforeVertical} after=${afterVertical}`,
);

await browser.close();

let failed = 0;
for (const result of assertions) {
  process.stdout.write(`${result.ok ? 'PASS' : 'FAIL'}  ${result.name}${result.detail ? `  (${result.detail})` : ''}\n`);
  if (!result.ok) {
    failed += 1;
  }
}
process.exit(failed === 0 ? 0 : 1);
