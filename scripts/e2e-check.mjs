import puppeteer from 'puppeteer-core';

const CHROME =
  process.env.CHROME_PATH ??
  '/home/hj/.cache/puppeteer/chrome/linux-157.0.8103.50/chrome-linux64/chrome';
const BASE = process.env.BASE_URL ?? 'http://127.0.0.1:5321';

const results = [];
function check(name, condition, detail = '') {
  results.push({ name, ok: Boolean(condition), detail });
  console.log(`${condition ? 'PASS' : 'FAIL'} - ${name}${detail ? ` (${detail})` : ''}`);
}

const browser = await puppeteer.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--no-sandbox', '--disable-setuid-sandbox'],
});

try {
  const page = await browser.newPage();
  await page.setViewport({ width: 1280, height: 800 });
  page.on('pageerror', (error) => check('页面无运行时错误', false, error.message));
  await page.goto(BASE, { waitUntil: 'networkidle0' });

  // 1. 虚拟化：120 行数据只挂载视口附近的少量 DOM。
  await page.waitForSelector('[role="listitem"]');
  const mountedCount = await page.$$eval('[role="listitem"]', (nodes) => nodes.length);
  check('虚拟列表仅挂载视口附近行', mountedCount < 30, `挂载 ${mountedCount} 行 / 共 120 行`);

  // 2. 展开 + 编辑多字段 + 未提交草稿。
  const firstRow = () => page.$('[role="listitem"] .row-card');
  const firstListItem = '.viewport [role="listitem"]';
  await page.click(`${firstListItem} [aria-label="展开详情"]`);
  await page.click(`${firstListItem} .btn:not(.pin-btn)`);
  await page.waitForSelector(`${firstListItem} textarea`);
  await page.$eval(`${firstListItem} input[type="text"]`, (input) => {
    input.value = 'E2E 未保存标题';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.type(`${firstListItem} textarea`, '\n追加一段长文本撑高行高………………');
  const draftBeforeReload = await page.$eval(
    `${firstListItem} input[type="text"]`,
    (input) => input.value,
  );
  check('草稿可编辑', draftBeforeReload.includes('E2E 未保存标题'));

  // 3. 滚动锚定：记录视口顶部锚点行，滚动后让上方某行增高，锚点行视觉位置应保持。
  const viewport = await page.$('.viewport');
  await viewport.evaluate((element) => {
    element.scrollTop = 600;
    element.dispatchEvent(new Event('scroll'));
  });
  await new Promise((resolve) => setTimeout(resolve, 200));

  const anchorSnapshot = await viewport.evaluate((element) => {
    const cards = [...element.querySelectorAll('.row-card')];
    const anchor = cards.find((card) => {
      const top = card.getBoundingClientRect().top - element.getBoundingClientRect().top;
      return top > 120;
    });
    return anchor
      ? {
          id: anchor.querySelector('.row-id')?.textContent,
          top: anchor.getBoundingClientRect().top,
        }
      : null;
  });

  // 让视口上方第一行的详情展开并撑高（触发 ResizeObserver → 锚定补偿）。
  await page.evaluate(() => {
    const firstCard = document.querySelector('.viewport .row-card');
    const detail = firstCard.querySelector('.detail');
    if (detail) detail.style.paddingBottom = '240px';
  });
  await new Promise((resolve) => setTimeout(resolve, 300));

  const anchorAfter = await viewport.evaluate((element, expectedId) => {
    const cards = [...element.querySelectorAll('.row-card')];
    const anchor = cards.find(
      (card) => card.querySelector('.row-id')?.textContent === expectedId,
    );
    return anchor ? anchor.getBoundingClientRect().top : null;
  }, anchorSnapshot.id);
  const drift = Math.abs(anchorAfter - anchorSnapshot.top);
  check('行高变化后滚动锚点不跳变', drift <= 2, `漂移 ${drift.toFixed(1)}px`);

  // 4. 滚动离开再返回（整页刷新）：展开状态与未提交草稿恢复。
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector(`${firstListItem} textarea`);
  const restoredDraft = await page.$eval(
    `${firstListItem} input[type="text"]`,
    (input) => input.value,
  );
  const stillEditing = await page.$(`${firstListItem} .editing-badge`);
  check('刷新后未提交草稿恢复', restoredDraft.includes('E2E 未保存标题'));
  check('刷新后编辑态与展开状态恢复', Boolean(stillEditing));

  // 5. 保存失败：标题改为含 fail，字段保持编辑态并显示具体错误。
  await page.$eval(`${firstListItem} input[type="text"]`, (input) => {
    input.value = 'this should fail';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click(`${firstListItem} button.btn.primary`);
  await page.waitForSelector('.error-banner', { timeout: 3000 });
  const errorText = await page.$eval('.field-error', (node) => node.textContent);
  const stillHasInput = await page.$(`${firstListItem} input[type="text"].invalid`);
  check('保存失败显示具体字段错误', /fail/.test(errorText), errorText);
  check('保存失败后字段保持编辑态', Boolean(stillHasInput));

  // 6. 固定行：固定后出现在置顶区域，刷新后仍固定。
  await page.click(`${firstListItem} .pin-btn`);
  await page.waitForSelector('.pinned-zone .row-card');
  const pinnedText = await page.$eval('.pinned-label', (node) => node.textContent);
  check('固定行置顶展示', pinnedText.includes('固定行（1）'));
  // 等待持久化防抖（150ms）落盘后再刷新。
  await new Promise((resolve) => setTimeout(resolve, 300));
  await page.reload({ waitUntil: 'networkidle0' });
  await page.waitForSelector('.pinned-zone .row-card');
  const pinnedAfterReload = await page.$('.pinned-zone .row-card');
  check('刷新后固定状态恢复', Boolean(pinnedAfterReload));

  // 7. 保存成功路径：恢复合法标题后保存退出编辑态。
  await page.waitForSelector('.pinned-zone input[type="text"]');
  await page.$eval('.pinned-zone input[type="text"]', (input) => {
    input.value = 'E2E 合法标题';
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await page.click('.pinned-zone button.btn.primary');
  await new Promise((resolve) => setTimeout(resolve, 600));
  const editingGone = await page.evaluate(
    () => !document.querySelector('.pinned-zone input[type="text"]'),
  );
  check('保存成功后退出编辑态', editingGone);
} finally {
  await browser.close();
}

const failed = results.filter((result) => !result.ok);
console.log(`\n${results.length - failed.length}/${results.length} 项通过`);
process.exit(failed.length === 0 ? 0 : 1);
