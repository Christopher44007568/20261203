import { LitElement, html, type TemplateResult } from "lit";
import { repeat } from "lit/directives/repeat.js";
import { gridStyles } from "../grid/styles.js";
import { createMatrixModel } from "../grid/dataset.js";
import { copyText } from "../grid/clipboard.js";
import {
  DEFAULT_ROWS,
  DEFAULT_TOTAL_COLS,
  FIXED_COLUMN_COUNT,
  DATA_COL_WIDTH,
  FROZEN_COL_WIDTH,
  HEADER_HEIGHT,
  OVERSCAN_COLS,
  OVERSCAN_ROWS,
  ROW_HEIGHT,
  type CellCoord,
  type MappingCheckReport,
  type MatrixModel,
  type ScrollAlign,
  type SelectionState,
} from "../grid/types.js";
import {
  alignmentScroll,
  clamp,
  clampScroll,
  computeWindow,
  indexFromOffset,
  windowsEqual,
  type WindowRange,
} from "../grid/virtual.js";
import { createSelection, rectCellCount, rectContains, sameCoord } from "../grid/selection.js";
import { buildTsv } from "../grid/tsv.js";
import { nextAnimationFrame, sampleCoordinates } from "../grid/verify.js";

export interface SelectionChangeDetail {
  selection: SelectionState | null;
  active: CellCoord | null;
}

export interface GridScrollDetail {
  topRow: number;
  leftCol: number;
  scrollTop: number;
  scrollLeft: number;
}

export interface CopyResultDetail {
  ok: boolean;
  cells: number;
  chars: number;
}

type HitZone = "body" | "row" | "header" | "corner";

interface HitResult {
  r: number;
  c: number;
  zone: HitZone;
}

interface GridRefs {
  shell: HTMLDivElement | null;
  corner: HTMLDivElement | null;
  viewport: HTMLDivElement | null;
  headerPane: HTMLDivElement | null;
  rowPane: HTMLDivElement | null;
  headerTrack: HTMLDivElement | null;
  rowTrack: HTMLDivElement | null;
}

const EDGE_SCROLL_PX = 28;
const EDGE_SCROLL_SPEED = 16;

/**
 * 四象限虚拟化矩阵：
 *  - 右下 .viewport 是唯一原生滚动容器，承载双向虚拟化的正文单元格；
 *  - 顶部表头层 / 左侧冻结列层通过 rAF 同步 transform，窗口索引与正文共用同一套数学；
 *  - 左上角 corner 为全选入口。
 * 坐标与像素位置始终是 itemSize 的精确整数映射。
 */
export class MatrixGrid extends LitElement {
  static override styles = gridStyles;

  static override properties = {
    model: { type: Object },
    rowWin: { type: Object },
    colWin: { type: Object },
    selection: { type: Object },
    active: { type: Object },
    viewW: { type: Number },
    viewH: { type: Number },
    dragLabel: { type: String },
  };

  model: MatrixModel = createMatrixModel({
    rows: DEFAULT_ROWS,
    metricCount: DEFAULT_TOTAL_COLS - FIXED_COLUMN_COUNT,
  });

  rowWin: WindowRange = { start: 0, end: OVERSCAN_ROWS + 14 };
  colWin: WindowRange = { start: 0, end: OVERSCAN_COLS + 10 };
  selection: SelectionState | null = null;
  active: CellCoord | null = null;
  viewW = 0;
  viewH = 0;
  dragLabel = "";

  private viewScrollTop = 0;
  private viewScrollLeft = 0;
  private scrollRaf = 0;
  private autoRaf = 0;
  private dragging = false;
  private lastPointer: { x: number; y: number } | null = null;
  private lastScrollEmit: GridScrollDetail | null = null;
  private resizeObserver: ResizeObserver | null = null;
  private refs: GridRefs = {
    shell: null,
    corner: null,
    viewport: null,
    headerPane: null,
    rowPane: null,
    headerTrack: null,
    rowTrack: null,
  };

  override disconnectedCallback(): void {
    super.disconnectedCallback();
    if (this.scrollRaf) cancelAnimationFrame(this.scrollRaf);
    this.stopAutoScroll();
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
  }

  protected override firstUpdated(): void {
    const root = this.renderRoot as HTMLElement;
    this.refs.shell = root.querySelector<HTMLDivElement>(".grid-shell");
    this.refs.corner = root.querySelector<HTMLDivElement>(".corner");
    this.refs.viewport = root.querySelector<HTMLDivElement>(".viewport");
    this.refs.headerPane = root.querySelector<HTMLDivElement>(".header-pane");
    this.refs.rowPane = root.querySelector<HTMLDivElement>(".row-pane");
    this.refs.headerTrack = root.querySelector<HTMLDivElement>(".header-track");
    this.refs.rowTrack = root.querySelector<HTMLDivElement>(".row-track");
    this.measureViewport();
    this.refresh();
    if (this.refs.viewport && typeof ResizeObserver !== "undefined") {
      this.resizeObserver = new ResizeObserver(() => this.measureViewport());
      this.resizeObserver.observe(this.refs.viewport);
    }
  }

  protected override updated(changed: Map<string, unknown>): void {
    if (changed.has("model")) {
      this.selection = null;
      this.active = null;
      this.dragLabel = "";
      this.dragging = false;
      this.stopAutoScroll();
      this.viewScrollTop = 0;
      this.viewScrollLeft = 0;
      if (this.refs.viewport) {
        this.refs.viewport.scrollTop = 0;
        this.refs.viewport.scrollLeft = 0;
      }
      this.refresh();
      this.emitSelection();
    }
  }

  private measureViewport(): void {
    const vp = this.refs.viewport;
    if (!vp) return;
    if (vp.clientWidth !== this.viewW || vp.clientHeight !== this.viewH) {
      this.viewW = vp.clientWidth;
      this.viewH = vp.clientHeight;
    }
    this.refresh();
  }

  private onViewportScroll = (): void => {
    if (this.scrollRaf) return;
    this.scrollRaf = requestAnimationFrame(() => {
      this.scrollRaf = 0;
      this.refresh();
      this.emitScroll();
    });
  };

  /** 读取原生滚动位置，同步冻结层 transform 与虚拟化窗口。 */
  private refresh(): void {
    const vp = this.refs.viewport;
    if (!vp) return;
    this.viewScrollTop = vp.scrollTop;
    this.viewScrollLeft = vp.scrollLeft;
    if (this.refs.headerTrack) {
      this.refs.headerTrack.style.transform = `translate3d(${-this.viewScrollLeft}px, 0, 0)`;
    }
    if (this.refs.rowTrack) {
      this.refs.rowTrack.style.transform = `translate3d(0, ${-this.viewScrollTop}px, 0)`;
    }
    const rowWin = computeWindow(
      this.viewScrollTop,
      vp.clientHeight,
      ROW_HEIGHT,
      this.model.rows,
      OVERSCAN_ROWS,
    );
    const colWin = computeWindow(
      this.viewScrollLeft,
      vp.clientWidth,
      DATA_COL_WIDTH,
      this.model.cols - 1,
      OVERSCAN_COLS,
    );
    if (!windowsEqual(rowWin, this.rowWin)) this.rowWin = rowWin;
    if (!windowsEqual(colWin, this.colWin)) this.colWin = colWin;
  }

  private emitScroll(): void {
    const detail: GridScrollDetail = {
      topRow: Math.floor(this.viewScrollTop / ROW_HEIGHT),
      leftCol: Math.floor(this.viewScrollLeft / DATA_COL_WIDTH) + 1,
      scrollTop: this.viewScrollTop,
      scrollLeft: this.viewScrollLeft,
    };
    const prev = this.lastScrollEmit;
    if (prev && prev.topRow === detail.topRow && prev.leftCol === detail.leftCol) return;
    this.lastScrollEmit = detail;
    this.dispatchEvent(new CustomEvent<GridScrollDetail>("grid-scroll", { detail, bubbles: true, composed: true }));
  }

  private emitSelection(): void {
    this.dispatchEvent(
      new CustomEvent<SelectionChangeDetail>("selection-change", {
        detail: { selection: this.selection, active: this.active },
        bubbles: true,
        composed: true,
      }),
    );
  }

  /** 视口坐标 -> 矩阵坐标（含四个象限的命中判定）。 */
  private hitTest(clientX: number, clientY: number): HitResult | null {
    const vp = this.refs.viewport;
    if (!vp) return null;
    const vpRect = vp.getBoundingClientRect();
    if (
      clientX >= vpRect.left &&
      clientX < vpRect.right &&
      clientY >= vpRect.top &&
      clientY < vpRect.bottom
    ) {
      const offsetX = clientX - vpRect.left + this.viewScrollLeft;
      const offsetY = clientY - vpRect.top + this.viewScrollTop;
      const k = indexFromOffset(offsetX, DATA_COL_WIDTH, this.model.cols - 1);
      const r = indexFromOffset(offsetY, ROW_HEIGHT, this.model.rows);
      return { r, c: k + 1, zone: "body" };
    }
    const rowPane = this.refs.rowPane;
    if (rowPane) {
      const rect = rowPane.getBoundingClientRect();
      if (clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom) {
        const offsetY = clientY - rect.top + this.viewScrollTop;
        return { r: indexFromOffset(offsetY, ROW_HEIGHT, this.model.rows), c: 0, zone: "row" };
      }
    }
    const headerPane = this.refs.headerPane;
    if (headerPane) {
      const rect = headerPane.getBoundingClientRect();
      if (clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom) {
        const offsetX = clientX - rect.left + this.viewScrollLeft;
        const k = indexFromOffset(offsetX, DATA_COL_WIDTH, this.model.cols - 1);
        return { r: -1, c: k + 1, zone: "header" };
      }
    }
    const corner = this.refs.corner;
    if (corner) {
      const rect = corner.getBoundingClientRect();
      if (clientX >= rect.left && clientX < rect.right && clientY >= rect.top && clientY < rect.bottom) {
        return { r: -1, c: 0, zone: "corner" };
      }
    }
    return null;
  }

  private onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const hit = this.hitTest(event.clientX, event.clientY);
    if (!hit) return;
    event.preventDefault();
    this.refs.shell?.focus({ preventScroll: true });
    this.dragging = true;
    this.lastPointer = { x: event.clientX, y: event.clientY };
    try {
      this.refs.shell?.setPointerCapture(event.pointerId);
    } catch {
      // 某些环境不支持指针捕获，window 级监听仍可兜底
    }

    if (hit.zone === "corner") {
      this.selection = createSelection({ r: 0, c: 0 }, { r: this.model.rows - 1, c: this.model.cols - 1 });
      this.active = { r: 0, c: 0 };
    } else if (hit.zone === "header") {
      const c = clamp(hit.c, 1, this.model.cols - 1);
      this.selection = createSelection({ r: 0, c }, { r: this.model.rows - 1, c });
      this.active = { r: 0, c };
    } else {
      const coord: CellCoord = { r: clamp(hit.r, 0, this.model.rows - 1), c: clamp(hit.c, 0, this.model.cols - 1) };
      this.selection = createSelection(coord, coord);
      this.active = coord;
    }
    this.updateDragLabel();
    this.emitSelection();
    this.startAutoScroll();
  };

  private onPointerMove = (event: PointerEvent): void => {
    this.lastPointer = { x: event.clientX, y: event.clientY };
    if (!this.dragging) return;
    this.applyDragFocus(event.clientX, event.clientY);
  };

  private applyDragFocus(clientX: number, clientY: number): void {
    const selection = this.selection;
    if (!selection) return;
    const hit = this.hitTest(clientX, clientY);
    if (!hit) return;
    let focus: CellCoord;
    if (hit.zone === "header") {
      focus = { r: this.model.rows - 1, c: clamp(hit.c, 1, this.model.cols - 1) };
    } else if (hit.zone === "corner") {
      focus = { r: this.model.rows - 1, c: this.model.cols - 1 };
    } else {
      focus = { r: clamp(hit.r, 0, this.model.rows - 1), c: clamp(hit.c, 0, this.model.cols - 1) };
    }
    if (sameCoord(focus, selection.focus)) return;
    this.selection = createSelection(selection.anchor, focus);
    this.active = focus;
    this.updateDragLabel();
    this.emitSelection();
  }

  private onPointerUp = (event: PointerEvent): void => {
    if (!this.dragging) return;
    this.dragging = false;
    this.dragLabel = "";
    this.stopAutoScroll();
    try {
      this.refs.shell?.releasePointerCapture(event.pointerId);
    } catch {
      // ignore
    }
    this.emitSelection();
  };

  private updateDragLabel(): void {
    if (!this.selection) {
      this.dragLabel = "";
      return;
    }
    const { rect } = this.selection;
    const rows = rect.r1 - rect.r0 + 1;
    const cols = rect.c1 - rect.c0 + 1;
    this.dragLabel = `选区 ${rows.toLocaleString()} 行 × ${cols} 列 · ${rectCellCount(rect).toLocaleString()} 格`;
  }

  /** 拖拽到视口边缘时自动滚动，并在滚动中持续更新焦点坐标。 */
  private startAutoScroll(): void {
    this.stopAutoScroll();
    const tick = (): void => {
      if (!this.dragging) {
        this.autoRaf = 0;
        return;
      }
      const vp = this.refs.viewport;
      const pointer = this.lastPointer;
      if (vp && pointer) {
        const rect = vp.getBoundingClientRect();
        let dx = 0;
        let dy = 0;
        if (pointer.x < rect.left + EDGE_SCROLL_PX) {
          dx = -Math.min(EDGE_SCROLL_SPEED, 2 + (rect.left + EDGE_SCROLL_PX - pointer.x) * 0.6);
        } else if (pointer.x > rect.right - EDGE_SCROLL_PX) {
          dx = Math.min(EDGE_SCROLL_SPEED, 2 + (pointer.x - (rect.right - EDGE_SCROLL_PX)) * 0.6);
        }
        if (pointer.y < rect.top + EDGE_SCROLL_PX) {
          dy = -Math.min(EDGE_SCROLL_SPEED, 2 + (rect.top + EDGE_SCROLL_PX - pointer.y) * 0.6);
        } else if (pointer.y > rect.bottom - EDGE_SCROLL_PX) {
          dy = Math.min(EDGE_SCROLL_SPEED, 2 + (pointer.y - (rect.bottom - EDGE_SCROLL_PX)) * 0.6);
        }
        if (dx !== 0 || dy !== 0) {
          vp.scrollLeft = clampScroll(vp.scrollLeft + dx, (this.model.cols - 1) * DATA_COL_WIDTH, vp.clientWidth);
          vp.scrollTop = clampScroll(vp.scrollTop + dy, this.model.rows * ROW_HEIGHT, vp.clientHeight);
          this.refresh();
          this.applyDragFocus(pointer.x, pointer.y);
        }
      }
      this.autoRaf = requestAnimationFrame(tick);
    };
    this.autoRaf = requestAnimationFrame(tick);
  }

  private stopAutoScroll(): void {
    if (this.autoRaf) cancelAnimationFrame(this.autoRaf);
    this.autoRaf = 0;
  }

  /** 把指定单元格滚动到视口（默认对齐起点），供跳转 / 自检调用。 */
  scrollToCell(r: number, c: number, align: ScrollAlign = "start"): void {
    const vp = this.refs.viewport;
    if (!vp) return;
    const rr = clamp(Math.floor(r), 0, this.model.rows - 1);
    const cc = clamp(Math.floor(c), 0, this.model.cols - 1);
    vp.scrollTop = alignmentScroll(rr, ROW_HEIGHT, vp.clientHeight, this.model.rows, align);
    if (cc >= 1) {
      const k = cc - 1;
      vp.scrollLeft = alignmentScroll(k, DATA_COL_WIDTH, vp.clientWidth, this.model.cols - 1, align);
    }
    this.refresh();
    this.emitScroll();
  }

  /** 键盘导航时仅在目标不可见时做最小滚动。 */
  private ensureCellVisible(r: number, c: number): void {
    const vp = this.refs.viewport;
    if (!vp) return;
    const top = r * ROW_HEIGHT;
    if (top < vp.scrollTop) vp.scrollTop = top;
    else if (top + ROW_HEIGHT > vp.scrollTop + vp.clientHeight) {
      vp.scrollTop = top + ROW_HEIGHT - vp.clientHeight;
    }
    if (c >= 1) {
      const left = (c - 1) * DATA_COL_WIDTH;
      if (left < vp.scrollLeft) vp.scrollLeft = left;
      else if (left + DATA_COL_WIDTH > vp.scrollLeft + vp.clientWidth) {
        vp.scrollLeft = left + DATA_COL_WIDTH - vp.clientWidth;
      }
    }
    this.refresh();
    this.emitScroll();
  }

  /** 工具栏「定位」入口：入参为 1-based 行号 / 列号。 */
  jumpTo(row1Based: number, col1Based: number): void {
    const r = clamp(Math.round(row1Based) - 1, 0, this.model.rows - 1);
    const c = clamp(Math.round(col1Based) - 1, 0, this.model.cols - 1);
    this.scrollToCell(r, c, "center");
    this.selection = createSelection({ r, c }, { r, c });
    this.active = { r, c };
    this.updateDragLabel();
    this.emitSelection();
  }

  private onKeyDown = (event: KeyboardEvent): void => {
    const target = event.target as HTMLElement | null;
    if (target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable)) {
      return;
    }
    const key = event.key;
    if ((event.ctrlKey || event.metaKey) && key.toLowerCase() === "c") {
      event.preventDefault();
      event.stopPropagation();
      void this.copySelection();
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      if ((event.ctrlKey || event.metaKey) && key === "Home") {
        event.preventDefault();
        this.moveActive(0, 0, event.shiftKey);
      } else if ((event.ctrlKey || event.metaKey) && key === "End") {
        event.preventDefault();
        this.moveActive(this.model.rows - 1, this.model.cols - 1, event.shiftKey);
      }
      return;
    }

    const current = this.active ?? this.selection?.focus ?? { r: 0, c: 0 };
    let { r, c } = current;
    let handled = true;
    const pageRows = Math.max(1, Math.floor((this.viewH || 600) / ROW_HEIGHT) - 2);
    switch (key) {
      case "ArrowUp":
        r -= 1;
        break;
      case "ArrowDown":
        r += 1;
        break;
      case "ArrowLeft":
        c -= 1;
        break;
      case "ArrowRight":
        c += 1;
        break;
      case "PageUp":
        r -= pageRows;
        break;
      case "PageDown":
        r += pageRows;
        break;
      case "Home":
        c = 0;
        break;
      case "End":
        c = this.model.cols - 1;
        break;
      default:
        handled = false;
    }
    if (!handled) return;
    event.preventDefault();
    this.moveActive(clamp(r, 0, this.model.rows - 1), clamp(c, 0, this.model.cols - 1), event.shiftKey);
  };

  private moveActive(r: number, c: number, extend: boolean): void {
    this.ensureCellVisible(r, c);
    const coord: CellCoord = { r, c };
    if (extend && this.selection) {
      this.selection = createSelection(this.selection.anchor, coord);
    } else {
      this.selection = createSelection(coord, coord);
    }
    this.active = coord;
    this.updateDragLabel();
    this.emitSelection();
  }

  /** 复制当前选区为规整 TSV。 */
  async copySelection(): Promise<boolean> {
    if (!this.selection) {
      this.dispatchEvent(
        new CustomEvent<CopyResultDetail>("copy-result", { detail: { ok: false, cells: 0, chars: 0 }, bubbles: true, composed: true }),
      );
      return false;
    }
    const { rect } = this.selection;
    const tsv = buildTsv(rect, (r, c) => this.model.getText(r, c));
    const ok = await copyText(tsv);
    this.dispatchEvent(
      new CustomEvent<CopyResultDetail>("copy-result", {
        detail: { ok, cells: rectCellCount(rect), chars: tsv.length },
        bubbles: true,
        composed: true,
      }),
    );
    return ok;
  }

  /** 读取已渲染单元格的文本（自检 / 外部校验用）。 */
  getRenderedCellText(r: number, c: number): string | null {
    const el = this.renderRoot.querySelector<HTMLElement>(`[data-r="${r}"][data-c="${c}"]`);
    if (!el) return null;
    // Lit 模板缩进会在 textContent 中带入首尾空白，归一化为单空格后与数据文本比较
    return (el.textContent ?? "").replace(/\s+/g, " ").trim();
  }

  /**
   * 滚动到一组确定性采样坐标并回读 DOM 文本，
   * 端到端验证「任意行列组合 -> 滚动定位 -> 坐标 -> 值」链路。
   */
  async runMappingCheck(samples?: CellCoord[]): Promise<MappingCheckReport> {
    const coords = samples ?? sampleCoordinates(this.model.rows, this.model.cols);
    const results: MappingCheckReport["results"] = [];
    for (const coord of coords) {
      this.scrollToCell(coord.r, coord.c, "start");
      await this.updateComplete;
      await nextAnimationFrame();
      const actual = this.getRenderedCellText(coord.r, coord.c) ?? "<未渲染>";
      const expected = this.model.getText(coord.r, coord.c);
      results.push({ r: coord.r, c: coord.c, expected, actual, ok: actual === expected });
    }
    return {
      total: results.length,
      passed: results.filter((item) => item.ok).length,
      results,
    };
  }

  private headerCoords(): number[] {
    const coords: number[] = [];
    for (let k = this.colWin.start; k <= this.colWin.end; k += 1) coords.push(k);
    return coords;
  }

  private rowCoords(): number[] {
    const coords: number[] = [];
    for (let r = this.rowWin.start; r <= this.rowWin.end; r += 1) coords.push(r);
    return coords;
  }

  private bodyCoords(): Array<{ r: number; k: number; c: number }> {
    const coords: Array<{ r: number; k: number; c: number }> = [];
    for (let r = this.rowWin.start; r <= this.rowWin.end; r += 1) {
      for (let k = this.colWin.start; k <= this.colWin.end; k += 1) {
        coords.push({ r, k, c: k + 1 });
      }
    }
    return coords;
  }

  private headerCellClass(c: number): string {
    const classes = ["cell", "header-cell"];
    const rect = this.selection?.rect;
    if (rect && c >= rect.c0 && c <= rect.c1) classes.push("col-selected");
    return classes.join(" ");
  }

  private rowCellClass(r: number): string {
    const classes = ["cell", "row-header-cell"];
    const rect = this.selection?.rect;
    if (rect && r >= rect.r0 && r <= rect.r1) classes.push("row-selected");
    return classes.join(" ");
  }

  private bodyCellClass(r: number, c: number, align: string): string {
    const classes = ["cell", "body-cell", `text-${align}`];
    const selection = this.selection;
    if (selection) {
      if (rectContains(selection.rect, r, c)) classes.push("in-selection");
      if (selection.anchor.r === r && selection.anchor.c === c) classes.push("anchor");
      if (selection.focus.r === r && selection.focus.c === c) classes.push("focus");
    }
    if (this.active && this.active.r === r && this.active.c === c) classes.push("active");
    return classes.join(" ");
  }

  render(): TemplateResult {
    const dataWidth = (this.model.cols - 1) * DATA_COL_WIDTH;
    const rowsHeight = this.model.rows * ROW_HEIGHT;
    const columns = this.model.columns;
    return html`
      <div
        class="grid-shell"
        role="grid"
        tabindex="0"
        aria-label="多维数据矩阵：拖拽选择区域，方向键移动，Shift 扩展，Ctrl+C 复制"
        aria-rowcount=${this.model.rows + 1}
        aria-colcount=${this.model.cols}
        @pointerdown=${this.onPointerDown}
        @pointermove=${this.onPointerMove}
        @pointerup=${this.onPointerUp}
        @pointercancel=${this.onPointerUp}
        @keydown=${this.onKeyDown}
      >
        <div
          class="corner"
          role="columnheader"
          title="点击选中整个矩阵"
        >
          <span class="corner-title">${columns[0]?.title ?? "实体编号"}</span>
          <span class="corner-sub">${this.model.rows.toLocaleString()} 行 × ${this.model.cols} 列</span>
        </div>

        <div class="pane header-pane" style=${this.viewW > 0 ? `width:${this.viewW}px;` : ""}>
          <div class="track header-track" style="width:${dataWidth}px;height:${HEADER_HEIGHT}px">
            ${repeat(
              this.headerCoords(),
              (k) => k,
              (k) => {
                const c = k + 1;
                const meta = columns[c];
                return html`
                  <div
                    class=${this.headerCellClass(c)}
                    style="transform: translate3d(${k * DATA_COL_WIDTH}px, 0, 0); width:${DATA_COL_WIDTH}px; height:${HEADER_HEIGHT}px"
                    data-c=${c}
                    role="columnheader"
                    title="第 ${c + 1} 列 · ${meta?.key ?? ""} · ${meta?.title ?? ""}"
                  >
                    <span class="col-title">${meta?.title ?? `C${c}`}</span>
                    <span class="col-key">${meta?.key ?? ""}</span>
                  </div>
                `;
              },
            )}
          </div>
        </div>

        <div class="pane row-pane" style=${this.viewH > 0 ? `height:${this.viewH}px;` : ""}>
          <div class="track row-track" style="width:${FROZEN_COL_WIDTH}px;height:${rowsHeight}px">
            ${repeat(
              this.rowCoords(),
              (r) => r,
              (r) => html`
                <div
                  class=${this.rowCellClass(r)}
                  style="transform: translate3d(0, ${r * ROW_HEIGHT}px, 0); width:${FROZEN_COL_WIDTH}px; height:${ROW_HEIGHT}px"
                  data-r=${r}
                  data-c="0"
                  role="rowheader"
                  title="第 ${r + 1} 行 · ${this.model.getText(r, 0)}"
                >
                  ${this.model.getText(r, 0)}
                </div>
              `,
            )}
          </div>
        </div>

        <div class="viewport" @scroll=${this.onViewportScroll} role="presentation">
          <div class="sizer" style="width:${dataWidth}px;height:${rowsHeight}px">
            ${repeat(
              this.bodyCoords(),
              (item) => `${item.r}:${item.c}`,
              (item) => {
                const meta = columns[item.c];
                return html`
                  <div
                    class=${this.bodyCellClass(item.r, item.c, meta?.align ?? "left")}
                    style="transform: translate3d(${item.k * DATA_COL_WIDTH}px, ${item.r * ROW_HEIGHT}px, 0); width:${DATA_COL_WIDTH}px; height:${ROW_HEIGHT}px"
                    data-r=${item.r}
                    data-c=${item.c}
                    role="gridcell"
                    title="第 ${item.r + 1} 行 · 第 ${item.c + 1} 列 · ${meta?.title ?? ""}: ${this.model.getText(item.r, item.c)}"
                  >
                    ${this.model.getText(item.r, item.c)}
                  </div>
                `;
              },
            )}
          </div>
        </div>

        ${this.dragging && this.dragLabel
          ? html`<div class="drag-badge" aria-hidden="true">${this.dragLabel}</div>`
          : null}
      </div>
    `;
  }
}

customElements.define("matrix-grid", MatrixGrid);
