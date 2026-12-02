import { TAB_BAR_STYLES } from './styles.js';
import type {
  ReorderSnapshot,
  TabBatchCloseDetail,
  TabCloseDetail,
  TabItem,
  TabReorderDetail,
} from './types.js';
import './confirm-dialog.js';
import type { TabConfirm } from './confirm-dialog.js';

const DRAG_THRESHOLD = 4;
const EDGE_ZONE = 48;
const MAX_SCROLL_SPEED = 14;

export class MultiTabBar extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['active-id'];
  }

  private _tabs: TabItem[] = [];
  private _activeId: string | null = null;
  private undoSnapshot: ReorderSnapshot | null = null;
  private undoTimer = 0;

  private strip!: HTMLElement;
  private indicator!: HTMLElement;
  private undoToast!: HTMLElement;
  private confirmBox!: TabConfirm;
  private prevBtn!: HTMLButtonElement;
  private nextBtn!: HTMLButtonElement;
  private resizeObserver: ResizeObserver | null = null;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    const style = document.createElement('style');
    style.textContent = TAB_BAR_STYLES;

    const bar = document.createElement('div');
    bar.className = 'bar';
    this.prevBtn = this.makeScrollButton('‹', -1);
    this.nextBtn = this.makeScrollButton('›', 1);
    this.strip = document.createElement('div');
    this.strip.className = 'strip';
    this.indicator = document.createElement('div');
    this.indicator.className = 'drop-indicator';
    this.strip.append(this.indicator);

    this.undoToast = document.createElement('div');
    this.undoToast.className = 'undo-toast';
    const undoLabel = document.createElement('span');
    undoLabel.textContent = '标签顺序已更改';
    const undoBtn = document.createElement('button');
    undoBtn.type = 'button';
    undoBtn.textContent = '撤销';
    undoBtn.addEventListener('click', () => this.undoReorder());
    this.undoToast.append(undoLabel, undoBtn);

    this.confirmBox = document.createElement('tab-confirm') as TabConfirm;

    bar.append(this.prevBtn, this.strip, this.nextBtn, this.undoToast);
    root.append(style, bar, this.confirmBox);

    this.strip.addEventListener('wheel', this.onWheel, { passive: false });
    this.strip.addEventListener('scroll', () => this.updateScrollButtons());
    this.strip.addEventListener('keydown', (e) => this.onKeyDown(e));
    this.strip.addEventListener('pointerdown', (e) => this.onPointerDown(e));
    this.strip.addEventListener('click', (e) => this.onClick(e));
    this.strip.addEventListener('dblclick', (e) => this.onDblClick(e));
  }

  connectedCallback(): void {
    this.resizeObserver = new ResizeObserver(() => this.updateScrollButtons());
    this.resizeObserver.observe(this.strip);
    this.render();
  }

  disconnectedCallback(): void {
    this.resizeObserver?.disconnect();
    this.stopAutoScroll();
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragCancel);
  }

  attributeChangedCallback(name: string, _old: string | null, value: string | null): void {
    if (name === 'active-id' && value !== this._activeId) {
      this._activeId = value;
      this.render();
    }
  }

  get tabs(): TabItem[] {
    return this._tabs.map((t) => ({ ...t }));
  }

  set tabs(value: TabItem[]) {
    this._tabs = value.map((t) => ({ ...t }));
    if (this._activeId && !this._tabs.some((t) => t.id === this._activeId)) {
      this._activeId = this._tabs.find((t) => !t.pinned)?.id ?? this._tabs[0]?.id ?? null;
    }
    this.render();
  }

  get activeId(): string | null {
    return this._activeId;
  }

  set activeId(id: string | null) {
    if (id && !this._tabs.some((t) => t.id === id)) return;
    this._activeId = id;
    this.render();
    if (id) this.scrollTabIntoView(id);
  }

  private makeScrollButton(label: string, dir: -1 | 1): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'scroll-btn';
    btn.textContent = label;
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', dir < 0 ? '向左滚动' : '向右滚动');
    btn.addEventListener('click', () => {
      this.strip.scrollBy({ left: dir * this.strip.clientWidth * 0.6, behavior: 'smooth' });
    });
    return btn;
  }

  private onWheel = (e: WheelEvent): void => {
    if (this.strip.scrollWidth <= this.strip.clientWidth) return;
    e.preventDefault();
    const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    this.strip.scrollLeft += delta;
  };

  private updateScrollButtons(): void {
    const overflow = this.strip.scrollWidth > this.strip.clientWidth + 1;
    this.prevBtn.classList.toggle('visible', overflow && this.strip.scrollLeft > 1);
    const maxLeft = this.strip.scrollWidth - this.strip.clientWidth;
    this.nextBtn.classList.toggle('visible', overflow && this.strip.scrollLeft < maxLeft - 1);
  }

  private render(): void {
    const focusedId = this.focusedTabId();
    for (const el of Array.from(this.strip.querySelectorAll<HTMLElement>('.tab'))) {
      el.remove();
    }
    this._tabs.forEach((tab, index) => {
      const el = document.createElement('div');
      el.className = 'tab';
      el.dataset.id = tab.id;
      el.setAttribute('role', 'tab');
      el.setAttribute('aria-selected', String(tab.id === this._activeId));
      el.tabIndex = tab.id === (focusedId ?? this._activeId) ? 0 : -1;
      el.title = tab.title;
      el.classList.toggle('active', tab.id === this._activeId);
      el.classList.toggle('pinned', !!tab.pinned);
      el.classList.toggle('dirty', !!tab.dirty);

      if (tab.pinned) {
        const pin = document.createElement('span');
        pin.className = 'pin-icon';
        pin.textContent = '📌';
        el.append(pin);
      }
      const title = document.createElement('span');
      title.className = 'title';
      title.textContent = tab.title;
      el.append(title);

      if (tab.dirty) {
        const dot = document.createElement('span');
        dot.className = 'dirty-dot';
        dot.title = '未保存';
        el.append(dot);
      }
      if (tab.closable !== false && !tab.pinned) {
        el.append(this.makeCloseButton(tab));
      }
      el.dataset.index = String(index);
      this.strip.append(el);
    });
    this.updateScrollButtons();
    // 重渲染后把焦点还给原先聚焦的标签，保证键盘操作连续
    if (focusedId && this._tabs.some((t) => t.id === focusedId)) {
      this.tabEl(focusedId)?.focus();
    }
  }

  private makeCloseButton(tab: TabItem): HTMLButtonElement {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'close-btn';
    btn.textContent = '×';
    btn.tabIndex = -1;
    btn.setAttribute('aria-label', `关闭 ${tab.title}`);
    btn.addEventListener('click', (e) => {
      e.stopPropagation();
      void this.closeTab(tab.id, 'button');
    });
    return btn;
  }

  // ---------- 拖拽重排 ----------
  private drag: {
    id: string;
    pointerId: number;
    startX: number;
    startY: number;
    startScrollLeft: number;
    lastX: number;
    started: boolean;
    insertIndex: number;
    rafId: number;
  } | null = null;

  private onPointerDown(e: PointerEvent): void {
    if (e.button !== 0) return;
    const tabEl = (e.target as HTMLElement).closest<HTMLElement>('.tab');
    if (!tabEl || (e.target as HTMLElement).closest('.close-btn')) return;
    const id = tabEl.dataset.id;
    if (!id) return;
    this.drag = {
      id,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startScrollLeft: this.strip.scrollLeft,
      lastX: e.clientX,
      started: false,
      insertIndex: -1,
      rafId: 0,
    };
    window.addEventListener('pointermove', this.onDragMove);
    window.addEventListener('pointerup', this.onDragEnd, { once: true });
    window.addEventListener('pointercancel', this.onDragCancel, { once: true });
  }

  private onDragMove = (e: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    drag.lastX = e.clientX;
    if (!drag.started) {
      const dx = Math.abs(e.clientX - drag.startX);
      const dy = Math.abs(e.clientY - drag.startY);
      if (dx < DRAG_THRESHOLD && dy < DRAG_THRESHOLD) return;
      if (dy > dx) {
        // 垂直滑动视为滚动意图，取消拖拽
        this.cleanupDrag();
        return;
      }
      drag.started = true;
      this.tabEl(drag.id)?.classList.add('dragging');
      this.strip.setPointerCapture?.(e.pointerId);
      drag.rafId = requestAnimationFrame(this.dragFrame);
    }
    e.preventDefault();
  };

  /** 每帧：边界自动滚动 + 跟随指针 + 更新插入指示线 */
  private dragFrame = (): void => {
    const drag = this.drag;
    if (!drag || !drag.started) return;
    const rect = this.strip.getBoundingClientRect();

    // 边界自动滚动：速度随深入边缘区域增大
    let scrollDelta = 0;
    if (drag.lastX < rect.left + EDGE_ZONE) {
      scrollDelta = -MAX_SCROLL_SPEED * (1 - Math.max(0, drag.lastX - rect.left) / EDGE_ZONE);
    } else if (drag.lastX > rect.right - EDGE_ZONE) {
      scrollDelta = MAX_SCROLL_SPEED * (1 - Math.max(0, rect.right - drag.lastX) / EDGE_ZONE);
    }
    if (scrollDelta !== 0) this.strip.scrollLeft += scrollDelta;

    // 让被拖标签跟随指针（补偿滚动位移）
    const el = this.tabEl(drag.id);
    if (el) {
      const dx = drag.lastX - drag.startX + (this.strip.scrollLeft - drag.startScrollLeft);
      el.style.transform = `translateX(${dx}px)`;
    }

    drag.insertIndex = this.computeInsertIndex(drag);
    this.positionIndicator(drag.insertIndex, drag.id);
    drag.rafId = requestAnimationFrame(this.dragFrame);
  };

  /**
   * 依据指针 x 与各标签中点计算插入位置（模型索引）。
   * 固定标签只能在固定区内移动，普通标签只能在普通区内移动。
   */
  private computeInsertIndex(drag: { id: string; lastX: number }): number {
    const draggedTab = this._tabs.find((t) => t.id === drag.id);
    if (!draggedTab) return -1;
    const zoneEls = Array.from(this.strip.querySelectorAll<HTMLElement>('.tab')).filter(
      (el) => el.classList.contains('pinned') === !!draggedTab.pinned,
    );
    // 统计指针右侧之前的元素个数（含被拖元素自身）
    let slot = 0;
    for (const el of zoneEls) {
      const r = el.getBoundingClientRect();
      if (drag.lastX > r.left + r.width / 2) slot += 1;
    }
    const draggedZonePos = zoneEls.findIndex((el) => el.dataset.id === drag.id);
    if (slot > draggedZonePos) slot -= 1;
    const others = zoneEls.filter((el) => el.dataset.id !== drag.id);
    if (others.length === 0) return this.indexOfTab(drag.id);
    if (slot >= others.length) {
      const last = others[others.length - 1];
      return Number(last?.dataset.index ?? 0) + 1;
    }
    return Number(others[slot]?.dataset.index ?? 0);
  }

  private positionIndicator(insertIndex: number, draggedId: string): void {
    if (insertIndex < 0) {
      this.indicator.style.display = 'none';
      return;
    }
    const currentIndex = this.indexOfTab(draggedId);
    if (insertIndex === currentIndex || insertIndex === currentIndex + 1) {
      // 原位，不显示指示线
      this.indicator.style.display = 'none';
      return;
    }
    const els = Array.from(this.strip.querySelectorAll<HTMLElement>('.tab'));
    let x: number;
    if (insertIndex >= this._tabs.length) {
      const last = els[els.length - 1];
      if (!last) return;
      x = last.offsetLeft + last.offsetWidth;
    } else {
      const target = els.find((el) => Number(el.dataset.index) === insertIndex);
      if (!target) return;
      x = target.offsetLeft;
    }
    this.indicator.style.display = 'block';
    this.indicator.style.left = `${x - 1}px`;
  }

  private onDragEnd = (e: PointerEvent): void => {
    const drag = this.drag;
    if (!drag || e.pointerId !== drag.pointerId) return;
    const { id, started, insertIndex } = drag;
    this.cleanupDrag();
    if (!started || insertIndex < 0) return;
    const fromIndex = this.indexOfTab(id);
    if (insertIndex === fromIndex || insertIndex === fromIndex + 1) return;
    const toIndex = insertIndex > fromIndex ? insertIndex - 1 : insertIndex;
    this.commitReorder(id, fromIndex, toIndex);
  };

  private onDragCancel = (): void => {
    this.cleanupDrag();
  };

  private cleanupDrag(): void {
    const drag = this.drag;
    if (!drag) return;
    if (drag.rafId) cancelAnimationFrame(drag.rafId);
    const el = this.tabEl(drag.id);
    if (el) {
      el.classList.remove('dragging');
      el.style.transform = '';
    }
    this.indicator.style.display = 'none';
    window.removeEventListener('pointermove', this.onDragMove);
    window.removeEventListener('pointerup', this.onDragEnd);
    window.removeEventListener('pointercancel', this.onDragCancel);
    this.drag = null;
  }

  private stopAutoScroll(): void {
    if (this.drag?.rafId) cancelAnimationFrame(this.drag.rafId);
  }

  /** 提交重排：记录快照供一次撤销（含活动标签与滚动位置） */
  private commitReorder(id: string, fromIndex: number, toIndex: number): void {
    if (fromIndex === toIndex) return;
    this.undoSnapshot = {
      order: this._tabs.map((t) => t.id),
      activeId: this._activeId,
      scrollLeft: this.strip.scrollLeft,
    };
    const [moved] = this._tabs.splice(fromIndex, 1);
    if (!moved) return;
    this._tabs.splice(toIndex, 0, moved);
    this.render();
    this.strip.scrollLeft = this.undoSnapshot.scrollLeft;
    this.scrollTabIntoView(id);
    this.showUndoToast();
    this.dispatchEvent(
      new CustomEvent<TabReorderDetail>('tab-reorder', {
        detail: { id, fromIndex, toIndex, order: this._tabs.map((t) => t.id) },
        bubbles: true,
      }),
    );
  }

  /** 撤销上一次重排，恢复活动标签与滚动位置（一次性） */
  undoReorder(): boolean {
    const snap = this.undoSnapshot;
    if (!snap) return false;
    this.undoSnapshot = null;
    this.hideUndoToast();
    const byId = new Map(this._tabs.map((t) => [t.id, t]));
    const restored: TabItem[] = [];
    for (const id of snap.order) {
      const tab = byId.get(id);
      if (tab) {
        restored.push(tab);
        byId.delete(id);
      }
    }
    // 快照后新增的标签排在末尾，已关闭的自然消失
    this._tabs = [...restored, ...byId.values()];
    this._activeId = snap.activeId && this._tabs.some((t) => t.id === snap.activeId)
      ? snap.activeId
      : this._activeId;
    this.render();
    this.strip.scrollLeft = snap.scrollLeft;
    if (this._activeId) this.tabEl(this._activeId)?.focus();
    this.dispatchEvent(new CustomEvent('tab-reorder-undo', { bubbles: true }));
    return true;
  }

  get canUndoReorder(): boolean {
    return this.undoSnapshot !== null;
  }

  private showUndoToast(): void {
    this.undoToast.classList.add('visible');
    window.clearTimeout(this.undoTimer);
    this.undoTimer = window.setTimeout(() => this.hideUndoToast(), 5000);
  }

  private hideUndoToast(): void {
    this.undoToast.classList.remove('visible');
    window.clearTimeout(this.undoTimer);
  }

  // ---------- 鼠标交互 ----------
  private onClick(e: MouseEvent): void {
    const tabEl = (e.target as HTMLElement).closest<HTMLElement>('.tab');
    if (!tabEl || (e.target as HTMLElement).closest('.close-btn')) return;
    const id = tabEl.dataset.id;
    if (id) this.activateTab(id);
  }

  private onDblClick(e: MouseEvent): void {
    const tabEl = (e.target as HTMLElement).closest<HTMLElement>('.tab');
    if (!tabEl) return;
    const id = tabEl.dataset.id;
    if (id) this.togglePin(id);
  }

  // ---------- 键盘 ----------
  private onKeyDown(e: KeyboardEvent): void {
    const focused = this.focusedTabId();
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
      if (this.undoReorder()) e.preventDefault();
      return;
    }
    if (!focused) return;
    const index = this.indexOfTab(focused);
    if (index < 0) return;

    const moveFocus = (to: number): void => {
      const clamped = Math.max(0, Math.min(this._tabs.length - 1, to));
      const id = this._tabs[clamped]?.id;
      if (!id) return;
      this.render();
      const el = this.tabEl(id);
      el?.focus();
      el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    };

    switch (e.key) {
      case 'ArrowLeft':
      case 'ArrowRight': {
        e.preventDefault();
        const dir = e.key === 'ArrowLeft' ? -1 : 1;
        if (e.ctrlKey || e.metaKey) {
          // Ctrl+方向键：移动标签本身（可撤销）
          this.moveTabByKeyboard(focused, dir);
        } else {
          moveFocus(index + dir);
        }
        break;
      }
      case 'Home':
        e.preventDefault();
        moveFocus(0);
        break;
      case 'End':
        e.preventDefault();
        moveFocus(this._tabs.length - 1);
        break;
      case 'Enter':
      case ' ':
        e.preventDefault();
        this.activateTab(focused);
        break;
      case 'Delete':
        e.preventDefault();
        void this.closeTab(focused, 'keyboard');
        break;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'w') {
      e.preventDefault();
      void this.closeTab(focused, 'keyboard');
    }
  }

  /** 键盘移动标签：与拖拽共用提交逻辑，因此同样可一次撤销 */
  private moveTabByKeyboard(id: string, dir: -1 | 1): void {
    const from = this.indexOfTab(id);
    const tab = this._tabs[from];
    if (!tab) return;
    // 目标位置不得越过固定/非固定分区边界
    const to = from + dir;
    const neighbor = this._tabs[to];
    if (!neighbor || !!neighbor.pinned !== !!tab.pinned) return;
    this.commitReorder(id, from, to);
    const el = this.tabEl(id);
    el?.focus();
    el?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // ---------- 批量关闭（固定标签始终保留） ----------
  async closeOthers(anchorId: string): Promise<void> {
    await this.batchClose('others', anchorId, (t) => t.id !== anchorId);
  }

  async closeToRight(anchorId: string): Promise<void> {
    const anchorIndex = this.indexOfTab(anchorId);
    if (anchorIndex < 0) return;
    await this.batchClose('right', anchorId, (t, i) => i > anchorIndex);
  }

  async closeUnpinned(): Promise<void> {
    await this.batchClose('unpinned', null, () => true);
  }

  async closeAll(): Promise<void> {
    await this.batchClose('all', null, () => true);
  }

  private async batchClose(
    kind: TabBatchCloseDetail['kind'],
    anchorId: string | null,
    predicate: (tab: TabItem, index: number) => boolean,
  ): Promise<void> {
    const victims = this._tabs.filter(
      (t, i) => !t.pinned && t.closable !== false && predicate(t, i),
    );
    if (victims.length === 0) return;

    const dirtyCount = victims.filter((t) => t.dirty).length;
    if (dirtyCount > 0) {
      const ok = await this.confirmBox.ask(
        `即将关闭 ${victims.length} 个标签，其中 ${dirtyCount} 个有未保存的更改。确定继续吗？`,
        { okText: '全部关闭', danger: true },
      );
      if (!ok) return;
    }

    const detail: TabBatchCloseDetail = {
      kind,
      anchorId,
      closingIds: victims.map((t) => t.id),
    };
    const ev = new CustomEvent<TabBatchCloseDetail>('tabs-batch-close', {
      detail,
      cancelable: true,
      bubbles: true,
    });
    if (!this.dispatchEvent(ev)) return;

    const closing = new Set(detail.closingIds);
    const activeClosing = this._activeId !== null && closing.has(this._activeId);
    this._tabs = this._tabs.filter((t) => !closing.has(t.id));
    if (activeClosing) {
      const anchor = anchorId && this._tabs.some((t) => t.id === anchorId)
        ? anchorId
        : this._tabs.find((t) => !t.pinned)?.id ?? this._tabs[0]?.id ?? null;
      this._activeId = anchor;
      if (anchor) {
        this.dispatchEvent(
          new CustomEvent('tab-activate', { detail: { id: anchor }, bubbles: true }),
        );
      }
    }
    this.render();
  }

  // ---------- 数据操作 ----------
  addTab(tab: TabItem, activate = true): void {
    if (this._tabs.some((t) => t.id === tab.id)) return;
    if (tab.pinned) {
      const lastPinned = this._tabs.map((t) => !!t.pinned).lastIndexOf(true);
      this._tabs.splice(lastPinned + 1, 0, { ...tab });
    } else {
      this._tabs.push({ ...tab });
    }
    this.render();
    if (activate) this.activateTab(tab.id);
  }

  updateTab(id: string, patch: Partial<Omit<TabItem, 'id'>>): void {
    const tab = this._tabs.find((t) => t.id === id);
    if (!tab) return;
    Object.assign(tab, patch);
    this.render();
  }
  private focusedTabId(): string | null {
    const active = this.shadowRoot?.activeElement;
    if (active instanceof HTMLElement && active.classList.contains('tab')) {
      return active.dataset.id ?? null;
    }
    return null;
  }

  private tabEl(id: string): HTMLElement | null {
    return this.strip.querySelector<HTMLElement>(`.tab[data-id="${CSS.escape(id)}"]`);
  }

  private indexOfTab(id: string): number {
    return this._tabs.findIndex((t) => t.id === id);
  }

  activateTab(id: string, focus = false): void {
    if (!this._tabs.some((t) => t.id === id)) return;
    const changed = this._activeId !== id;
    this._activeId = id;
    this.render();
    this.scrollTabIntoView(id);
    if (focus) this.tabEl(id)?.focus();
    if (changed) {
      this.dispatchEvent(new CustomEvent('tab-activate', { detail: { id }, bubbles: true }));
    }
  }

  scrollTabIntoView(id: string): void {
    this.tabEl(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  /** 关闭标签；固定/未保存标签需确认。返回是否真正关闭。 */
  async closeTab(id: string, reason: TabCloseDetail['reason'] = 'api'): Promise<boolean> {
    const tab = this._tabs.find((t) => t.id === id);
    if (!tab || tab.closable === false) return false;

    if (tab.pinned) {
      const ok = await this.confirmBox.ask(`「${tab.title}」是固定标签，确定要关闭吗？`, {
        okText: '关闭',
        danger: true,
      });
      if (!ok) return false;
    } else if (tab.dirty) {
      const ok = await this.confirmBox.ask(`「${tab.title}」有未保存的更改，关闭将丢失这些更改。`, {
        okText: '仍要关闭',
        danger: true,
      });
      if (!ok) return false;
    }

    const ev = new CustomEvent<TabCloseDetail>('tab-close', {
      detail: { id, reason },
      cancelable: true,
      bubbles: true,
    });
    if (!this.dispatchEvent(ev)) return false;
    this.removeTab(id);
    return true;
  }

  private removeTab(id: string): void {
    const index = this.indexOfTab(id);
    if (index < 0) return;
    this._tabs.splice(index, 1);
    if (this._activeId === id) {
      const next = this._tabs[Math.min(index, this._tabs.length - 1)];
      this._activeId = next?.id ?? null;
      if (next) {
        this.dispatchEvent(
          new CustomEvent('tab-activate', { detail: { id: next.id }, bubbles: true }),
        );
      }
    }
    this.render();
  }

  togglePin(id: string): void {
    const tab = this._tabs.find((t) => t.id === id);
    if (!tab) return;
    tab.pinned = !tab.pinned;
    // 固定区始终位于前部：重排数组保持 pinned 分组
    this._tabs.sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned));
    this.render();
    this.scrollTabIntoView(id);
    this.dispatchEvent(
      new CustomEvent('tab-pin', {
        detail: { id, pinned: tab.pinned },
        bubbles: true,
      }),
    );
  }
}

if (!customElements.get('multi-tab-bar')) {
  customElements.define('multi-tab-bar', MultiTabBar);
}
