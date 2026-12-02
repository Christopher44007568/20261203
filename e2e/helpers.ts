import type { Locator, Page } from '@playwright/test';

export function viewportLocator(page: Locator | Page) {
  return page.locator('app-root').locator('feed-list').locator('.viewport');
}

export function feedListLocator(page: Page) {
  return page.locator('app-root').locator('feed-list');
}

export async function readAnchorState(page: Page) {
  return page.evaluate(() => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list')!;
    const container = feedList.shadowRoot!.querySelector(
      '.viewport',
    ) as HTMLElement;
    const rows = Array.from(
      container.querySelectorAll<HTMLElement>('[data-row-key]'),
    );
    const containerTop = container.getBoundingClientRect().top;
    const anchor = rows.find((row) => {
      const rect = row.getBoundingClientRect();
      const pinned =
        row.classList.contains('group-row') &&
        Math.abs(rect.top - containerTop) <= 1;
      return !pinned && rect.bottom > containerTop;
    })!;
    return {
      key: anchor.dataset.rowKey as string,
      viewportTop: anchor.getBoundingClientRect().top,
      scrollTop: container.scrollTop,
    };
  });
}

export async function readAnchorPosition(page: Page, key: string) {
  return page.evaluate((rowKey) => {
    const appRoot = document.querySelector('app-root')!;
    const feedList = appRoot.shadowRoot!.querySelector('feed-list');
    if (!feedList) return { exists: false as const };
    const container = feedList.shadowRoot!.querySelector(
      '.viewport',
    ) as HTMLElement;
    const anchor = container.querySelector<HTMLElement>(
      `[data-row-key="${rowKey}"]`,
    );
    if (!anchor) return { exists: false as const };
    return {
      exists: true as const,
      viewportTop: anchor.getBoundingClientRect().top,
      scrollTop: container.scrollTop,
    };
  }, key);
}
