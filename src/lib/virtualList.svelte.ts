import type { TaskRecord } from './types';

export const DEFAULT_ROW_HEIGHT = 64;
const OVERSCAN = 6;

/**
 * 可变行高虚拟列表引擎。
 *
 * 锚定策略（与浏览器原生滚动锚定语义一致）：
 * - 高度变化的行位于视口之上：按高度差补偿 scrollTop，视口内容纹丝不动；
 * - 高度变化的行位于视口之内或之下：不调整滚动，行自身向下生长（原生编辑体验）。
 */
export class VirtualScroller {
  records = $state<TaskRecord[]>([]);
  heights: Record<string, number> = $state({});
  scrollTop = $state(0);
  viewportHeight = $state(600);
  private viewportEl: HTMLElement | null = null;

  constructor(records: TaskRecord[]) {
    this.records = records;
  }

  setViewport(el: HTMLElement | null) {
    this.viewportEl = el;
    if (el) {
      // jsdom 下 clientHeight 恒为 0，回退到默认视口高度保证行可挂载。
      this.viewportHeight = el.clientHeight > 0 ? el.clientHeight : 600;
    }
  }

  handleScroll() {
    if (this.viewportEl) this.scrollTop = this.viewportEl.scrollTop;
  }

  private heightAt(index: number): number {
    return this.heights[this.records[index].id] ?? DEFAULT_ROW_HEIGHT;
  }

  offsetOf(id: string): number {
    let offset = 0;
    for (let i = 0; i < this.records.length; i += 1) {
      if (this.records[i].id === id) return offset;
      offset += this.heightAt(i);
    }
    return offset;
  }

  get totalHeight(): number {
    let total = 0;
    for (let i = 0; i < this.records.length; i += 1) total += this.heightAt(i);
    return total;
  }

  /** 返回当前需要挂载的行区间（含 overscan）。 */
  get visibleRange(): { start: number; end: number } {
    const top = Math.max(0, this.scrollTop - OVERSCAN * DEFAULT_ROW_HEIGHT);
    const bottom = this.scrollTop + this.viewportHeight + OVERSCAN * DEFAULT_ROW_HEIGHT;
    let offset = 0;
    let start = 0;
    let end = this.records.length;
    let startFound = false;
    for (let i = 0; i < this.records.length; i += 1) {
      const height = this.heightAt(i);
      if (!startFound && offset + height >= top) {
        start = i;
        startFound = true;
      }
      if (startFound && offset > bottom) {
        end = i;
        break;
      }
      offset += height;
    }
    return { start, end };
  }

  get visibleRecords(): TaskRecord[] {
    const { start, end } = this.visibleRange;
    return this.records.slice(start, end);
  }

  /**
   * 行元素测量回调。高度变化时执行滚动锚定补偿。
   * 返回 true 表示本次测量触发了锚点补偿。
   */
  measure(id: string, newHeight: number): boolean {
    if (!newHeight || !Number.isFinite(newHeight)) return false;
    const oldHeight = this.heights[id];
    if (oldHeight === newHeight) return false;

    const rowOffset = this.offsetOf(id);
    const previousTop = this.scrollTop;
    const delta = oldHeight === undefined ? 0 : newHeight - oldHeight;

    this.heights[id] = newHeight;

    // 仅当变化行整体位于视口上方时，才补偿滚动位置。
    if (oldHeight !== undefined && rowOffset + oldHeight <= previousTop + 1 && delta !== 0) {
      const next = Math.max(0, previousTop + delta);
      if (this.viewportEl) this.viewportEl.scrollTop = next;
      this.scrollTop = next;
      return true;
    }
    return false;
  }
}
