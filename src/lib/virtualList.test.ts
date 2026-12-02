import { describe, expect, it } from 'vitest';
import { createRecords } from './data';
import { DEFAULT_ROW_HEIGHT, VirtualScroller } from './virtualList.svelte';

describe('VirtualScroller 滚动锚定', () => {
  const records = createRecords(30);

  function makeScroller(): VirtualScroller {
    const scroller = new VirtualScroller(records);
    scroller.viewportHeight = 400;
    const fakeViewport = {
      scrollTop: 0,
      clientHeight: 400,
    } as unknown as HTMLElement;
    scroller.setViewport(fakeViewport);
    return scroller;
  }

  it('首次测量只记录高度，不补偿滚动', () => {
    const scroller = makeScroller();
    const adjusted = scroller.measure(records[0].id, 80);
    expect(adjusted).toBe(false);
    expect(scroller.heights[records[0].id]).toBe(80);
  });

  it('视口上方的行变高：scrollTop 同步增加，视口内容不跳变', () => {
    const scroller = makeScroller();
    scroller.measure(records[2].id, 64);
    scroller.measure(records[3].id, 64);
    scroller.scrollTop = 500;
    (scroller as unknown as { viewportEl: HTMLElement }).viewportEl.scrollTop = 500;

    const beforeOffset = scroller.offsetOf(records[10].id);
    const adjusted = scroller.measure(records[2].id, 140);

    expect(adjusted).toBe(true);
    expect(scroller.scrollTop).toBe(576);
    // 锚点行的新偏移与新 scrollTop 之差保持不变。
    expect(scroller.offsetOf(records[10].id) - scroller.scrollTop).toBe(beforeOffset - 500);
  });

  it('视口上方的行变矮：scrollTop 同步减小且不小于 0', () => {
    const scroller = makeScroller();
    scroller.measure(records[1].id, 200);
    scroller.scrollTop = 600;
    (scroller as unknown as { viewportEl: HTMLElement }).viewportEl.scrollTop = 600;

    scroller.measure(records[1].id, 80);
    expect(scroller.scrollTop).toBe(480);

    // 几何上：变化行整体位于视口上方意味着 scrollTop >= 行底，
    // 因此收缩补偿后 scrollTop 必然 >= 0。
    scroller.measure(records[0].id, 200);
    scroller.scrollTop = 250;
    (scroller as unknown as { viewportEl: HTMLElement }).viewportEl.scrollTop = 250;
    scroller.measure(records[0].id, 64);
    expect(scroller.scrollTop).toBe(114);
  });

  it('视口内的行高度变化：不调整滚动位置（原生向下生长）', () => {
    const scroller = makeScroller();
    scroller.measure(records[5].id, 64);
    scroller.scrollTop = 200;
    (scroller as unknown as { viewportEl: HTMLElement }).viewportEl.scrollTop = 200;

    const adjusted = scroller.measure(records[5].id, 220);
    expect(adjusted).toBe(false);
    expect(scroller.scrollTop).toBe(200);
  });

  it('visibleRange 依据测量高度裁剪，仅挂载视口附近的行', () => {
    const scroller = makeScroller();
    for (const record of records) scroller.measure(record.id, 100);
    scroller.scrollTop = 1000;
    const { start, end } = scroller.visibleRange;
    expect(start).toBeLessThan(10);
    expect(end).toBeGreaterThan(14);
    expect(end - start).toBeLessThan(records.length);
  });

  it('totalHeight 回退默认行高', () => {
    const scroller = makeScroller();
    expect(scroller.totalHeight).toBe(records.length * DEFAULT_ROW_HEIGHT);
  });
});
