import { expect, test } from '@playwright/test';
import {
  feedListLocator,
  readAnchorPosition,
  readAnchorState,
  viewportLocator,
} from './helpers.js';

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.evaluate(() => {
    localStorage.clear();
    sessionStorage.clear();
  });
  await page.goto('/');
  await viewportLocator(page).waitFor();
});

test('可视区上方异步插入多条记录后，锚点元素视口位置保持不变', async ({ page }) => {
  const viewport = viewportLocator(page);
  await viewport.evaluate((element) => element.scrollTo(0, 900));
  await page.waitForTimeout(100);

  const before = await readAnchorState(page);

  await page.getByRole('button', { name: '上方异步插入 6 条' }).click();
  await expect(feedListLocator(page).locator('.status')).toContainText('完成');

  const after = await readAnchorPosition(page, before.key);

  expect(after.exists).toBe(true);
  if (after.exists) {
    expect(after.viewportTop).toBeCloseTo(before.viewportTop, 0);
    expect(after.scrollTop).toBeGreaterThan(before.scrollTop);
  }
});

test('进入详情页再返回，恢复到原锚点且视口偏移一致', async ({ page }) => {
  const viewport = viewportLocator(page);
  await viewport.evaluate((element) => element.scrollTo(0, 1400));
  await page.waitForTimeout(100);

  const before = await page.evaluate(() => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list')!;
    const container = feedList.shadowRoot!.querySelector(
      '.viewport',
    ) as HTMLElement;
    const item = Array.from(
      container.querySelectorAll<HTMLElement>('.item-row'),
    ).find((row) => row.offsetTop + row.offsetHeight > container.scrollTop)!;
    return {
      key: item.dataset.rowKey as string,
      viewportTop: item.getBoundingClientRect().top,
    };
  });
  expect(before.key.startsWith('item:')).toBe(true);
  await viewport.locator(`[data-row-key="${before.key}"]`).click();
  await page.waitForURL(/#\/detail\//);
  await page.getByRole('button', { name: /返回列表/ }).click();
  await page.waitForURL(/#\/$/);
  await page.waitForTimeout(150);

  const after = await readAnchorPosition(page, before.key);
  const storedSnapshot = await page.evaluate(() =>
    JSON.parse(sessionStorage.getItem('scroll-anchor:snapshot:v1') ?? 'null'),
  );

  expect(after.exists).toBe(true);
  if (after.exists) {
    expect(after.viewportTop - (await viewport.evaluate((el) => el.getBoundingClientRect().top))).toBeCloseTo(
      storedSnapshot.offsetFromViewportTop,
      0,
    );
  }
  await expect(feedListLocator(page).locator('.status')).toContainText(
    '已恢复到原锚点',
  );
});

test('锚点所在分组被删除时，回退到最近分组', async ({ page }) => {
  const viewport = viewportLocator(page);
  await viewport.evaluate((element) => element.scrollTo(0, 1200));
  await page.waitForTimeout(100);

  await page.getByRole('button', { name: /删除锚点分组/ }).click();
  await expect(feedListLocator(page).locator('.status .fallback')).toContainText(
    '回退到最近分组',
  );

  const fallback = await page.evaluate(() => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list')!;
    const container = feedList.shadowRoot!.querySelector(
      '.viewport',
    ) as HTMLElement;
    const marked = container.querySelector<HTMLElement>('.anchor-mark');
    return {
      isGroup: marked?.classList.contains('group-row') ?? false,
      nearTop: marked
        ? Math.abs(
            marked.getBoundingClientRect().top -
              container.getBoundingClientRect().top,
          ) < 2
        : false,
    };
  });
  expect(fallback.isGroup).toBe(true);
  expect(fallback.nearTop).toBe(true);
});
