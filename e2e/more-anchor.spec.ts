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

test('展开可视区上方条目导致行高变化时，当前锚点视口位置不跳动', async ({ page }) => {
  const viewport = viewportLocator(page);
  await viewport.evaluate((element) => element.scrollTo(0, 1600));
  await page.waitForTimeout(100);

  const before = await readAnchorState(page);

  await page.evaluate(() => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list')!;
    const container = feedList.shadowRoot!.querySelector(
      '.viewport',
    ) as HTMLElement;
    const aboveItem = Array.from(
      container.querySelectorAll<HTMLElement>('.item-row'),
    ).find(
      (row) =>
        row.getBoundingClientRect().bottom <=
        container.getBoundingClientRect().top + 1,
    );
    aboveItem
      ?.querySelector<HTMLElement>('.actions button')
      ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
  await page.waitForTimeout(300);

  const after = await readAnchorPosition(page, before.key);
  expect(after.exists).toBe(true);
  if (after.exists) {
    expect(after.viewportTop).toBeCloseTo(before.viewportTop, 0);
  }
});

test('详情页删除锚点条目后返回，自动回退到所属分组', async ({ page }) => {
  const viewport = viewportLocator(page);
  await viewport.evaluate((element) => element.scrollTo(0, 1600));
  await page.waitForTimeout(100);

  const before = await readAnchorState(page);
  if (!before.key.startsWith('item:')) {
    throw new Error('测试前置条件失败：锚点不是条目行');
  }

  await viewport
    .locator(`[data-row-key="${before.key}"]`)
    .evaluate((element) =>
      element.dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
  await page.waitForURL(/#\/detail\//);
  await page.getByRole('button', { name: /在详情页删除/ }).click();
  await page.waitForURL(/#\/$/);
  await page.waitForTimeout(200);

  await expect(feedListLocator(page).locator('.status .fallback')).toContainText(
    '回退到最近分组',
  );
  const fallback = await page.evaluate(() => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list')!;
    const marked = feedList.shadowRoot!.querySelector<HTMLElement>('.anchor-mark');
    return marked?.classList.contains('group-row') ?? false;
  });
  expect(fallback).toBe(true);
});
