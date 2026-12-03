import { expect, test, type Page } from '@playwright/test';

interface Diagnostics {
  loaded: number;
  rendered: number;
  measured: number;
  contentHeight: number;
  columnHeights: number[];
  columnItemCounts: number[];
  checksum: string;
  scrollTop: number;
  anchor: { id: string; offset: number } | null;
  compensation: number;
  revision: number;
}

async function diagnostics(page: Page): Promise<Diagnostics> {
  return page.evaluate(() => {
    if (!window.fluxMasonry) {
      throw new Error('fluxMasonry is not mounted');
    }
    return window.fluxMasonry.getDiagnostics();
  });
}

async function anchorY(page: Page, id: string): Promise<number | null> {
  return page.evaluate((anchorId) => {
    const host = document.querySelector('flux-app');
    const card = host?.shadowRoot?.querySelector(
      `note-card[data-note-id="${anchorId}"]`,
    );
    return card?.getBoundingClientRect().y ?? null;
  }, id);
}

async function panelStats(page: Page) {
  return page.evaluate(() => {
    const root = document.querySelector('flux-app')?.shadowRoot;
    const panel = root?.querySelector('.canvas-panel');
    const columns = Array.from(
      root?.querySelectorAll('.column-stat') ?? [],
      (element) => ({
        height: Number(element.getAttribute('data-column-height')),
        count: Number(element.getAttribute('data-item-count')),
      }),
    );
    return {
      contentHeight: Number(panel?.getAttribute('data-content-height')),
      checksum: panel?.getAttribute('data-checksum') ?? '',
      loaded: Number(panel?.getAttribute('data-loaded')),
      columns,
    };
  });
}

test.beforeEach(async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => {
    const snapshot = window.fluxMasonry?.getDiagnostics();
    return Boolean(snapshot && snapshot.revision >= 3 && snapshot.measured >= 6);
  });
});

test('renders virtual cards and exposes consistent column heights', async ({
  page,
}) => {
  const snapshot = await diagnostics(page);
  expect(snapshot.loaded).toBe(48);
  expect(snapshot.rendered).toBeLessThan(snapshot.loaded);
  expect(snapshot.columnHeights).toHaveLength(3);
  expect(snapshot.checksum).toBe(snapshot.columnHeights.join(':'));
  expect(Math.max(...snapshot.columnHeights)).toBe(snapshot.contentHeight);

  const panel = await panelStats(page);
  expect(panel.contentHeight).toBe(snapshot.contentHeight);
  expect(panel.checksum).toBe(snapshot.checksum);
  expect(panel.loaded).toBe(snapshot.loaded);
  expect(panel.columns.map((column) => column.height)).toEqual(
    snapshot.columnHeights,
  );
  expect(panel.columns.map((column) => column.count)).toEqual(
    snapshot.columnItemCounts,
  );
});

test('inserting above a mid-list anchor keeps the card fixed in the viewport', async ({
  page,
}) => {
  await page.getByRole('button', { name: '定位中部' }).click();
  await page.waitForFunction(
    () => window.fluxMasonry!.getDiagnostics().scrollTop > 1000,
  );

  const before = await diagnostics(page);
  expect(before.anchor).not.toBeNull();
  const anchorId = before.anchor?.id ?? '';
  const yBefore = await anchorY(page, anchorId);

  await page.getByRole('button', { name: /上方插入 3 条/ }).click();
  await page.waitForFunction(
    (loaded) => window.fluxMasonry!.getDiagnostics().loaded === loaded + 3,
    before.loaded,
  );
  await page.waitForTimeout(700);

  const after = await diagnostics(page);
  const yAfter = await anchorY(page, anchorId);
  expect(yAfter).not.toBeNull();
  expect(Math.abs((yAfter ?? 0) - (yBefore ?? 0))).toBeLessThan(1);
  expect(after.anchor?.id).toBe(anchorId);
  expect(
    Math.abs((after.anchor?.offset ?? 0) - (before.anchor?.offset ?? 0)),
  ).toBeLessThan(1);
  expect(after.compensation).toBeGreaterThan(0);
  expect(after.checksum).toBe(after.columnHeights.join(':'));
});

test('height probes and column changes preserve the active anchor', async ({
  page,
}) => {
  await page.getByRole('button', { name: '定位中部' }).click();
  await page.waitForFunction(
    () => window.fluxMasonry!.getDiagnostics().scrollTop > 1000,
  );

  const actions: (string | RegExp)[] = [
    /改变卡片高度/,
    '2 列',
    '4 列',
    '3 列',
  ];
  for (const action of actions) {
    const before = await diagnostics(page);
    expect(before.anchor).not.toBeNull();
    const anchorId = before.anchor?.id ?? '';
    const yBefore = await anchorY(page, anchorId);
    await page.getByRole('button', { name: action }).click();
    await page.waitForTimeout(1200);
    const yAfter = await anchorY(page, anchorId);
    expect(yAfter).not.toBeNull();
    expect(Math.abs((yAfter ?? 0) - (yBefore ?? 0))).toBeLessThan(1);
  }
});

test('loads the next batch when the viewport approaches the bottom', async ({
  page,
}) => {
  const initial = await diagnostics(page);
  await page.evaluate(() => {
    const viewport = document
      .querySelector('flux-app')
      ?.shadowRoot?.querySelector('#canvas-viewport');
    if (viewport) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  });
  await page.waitForFunction(
    (loaded) => window.fluxMasonry!.getDiagnostics().loaded > loaded,
    initial.loaded,
  );

  const after = await diagnostics(page);
  expect(after.loaded).toBe(initial.loaded + 18);
  expect(after.rendered).toBeLessThan(after.loaded);
});
