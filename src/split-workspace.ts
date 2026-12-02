import {
  DIVIDER_THICKNESS,
  clamp,
  distributeEvenly,
  reconcileSizes,
  resizePair,
  type Orientation,
  type PanelState,
} from './layout.js';
import {
  clearLayout,
  loadLayout,
  saveLayout,
  type StoredLayout,
} from './storage.js';
import { SplitDivider } from './split-divider.js';
import { SplitPanel } from './split-panel.js';

export interface WorkspaceLayoutDetail {
  panels: PanelState[];
  orientation: Orientation;
}

const RESIZE_EVENT = 'split-divider-resize';
const RESET_EVENT = 'split-divider-reset';
const DRAG_START_EVENT = 'split-drag-start';
const DRAG_END_EVENT = 'split-drag-end';
const CONSTRAINT_EVENT = 'split-panel-constraint-change';

/**
 * `<split-workspace>` — arranges `<split-panel>` children into a resizable
 * split layout with interactive `<split-divider>` handles.
 *
 * Attributes:
 *   id            required-ish identifier used for localStorage persistence
 *   orientation   "horizontal" (default) or "vertical"
 *   storage-key   override the persistence key; set "none" to disable saving
 *   auto-save     when present, layout changes persist immediately
 */
export class SplitWorkspace extends HTMLElement {
  static get observedAttributes(): string[] {
    return ['orientation', 'storage-key', 'auto-save'];
  }

  #orientation: Orientation = 'horizontal';
  #panels: SplitPanel[] = [];
  #dividers: SplitDivider[] = [];
  #states: PanelState[] = [];
  #resizeObserver: ResizeObserver | null = null;
  #dirty = false;
  #restoreAttempted = false;
  #lastAvailable = -1;

  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this.shadowRoot!.innerHTML = `
      <style>
        :host {
          display: block;
          box-sizing: border-box;
          width: 100%;
          height: 100%;
          min-width: 0;
          min-height: 0;
          overflow: auto;
          background: var(--workspace-background, #f2f4f7);
        }
        .track {
          display: flex;
          box-sizing: border-box;
          width: 100%;
          height: 100%;
        }
        :host([orientation='vertical']) .track {
          flex-direction: column;
        }
        slot {
          display: contents;
        }
        ::slotted(split-panel) {
          flex: 0 0 auto;
          min-width: 0;
          min-height: 0;
        }
        ::slotted(split-divider) {
          flex: 0 0 auto;
        }
        :host([orientation='horizontal']) ::slotted(split-divider) {
          width: var(--divider-thickness, 8px);
          align-self: stretch;
        }
        :host([orientation='vertical']) ::slotted(split-divider) {
          height: var(--divider-thickness, 8px);
          align-self: stretch;
        }
      </style>
      <div class="track" part="track">
        <slot></slot>
      </div>
    `;
  }

  connectedCallback(): void {
    this.#orientation =
      this.getAttribute('orientation') === 'vertical'
        ? 'vertical'
        : 'horizontal';
    this.addEventListener(RESIZE_EVENT, this.#onDividerResize);
    this.addEventListener(RESET_EVENT, this.#onDividerReset);
    this.addEventListener(DRAG_START_EVENT, this.#onDragStart);
    this.addEventListener(DRAG_END_EVENT, this.#onDragEnd);
    this.addEventListener(CONSTRAINT_EVENT, this.#onConstraintChange);

    this.#buildLayout();
    this.#restoreAttempted = true;

    if (typeof ResizeObserver !== 'undefined') {
      this.#resizeObserver = new ResizeObserver(() => this.#handleHostResize());
      this.#resizeObserver.observe(this);
    }
  }

  disconnectedCallback(): void {
    this.removeEventListener(RESIZE_EVENT, this.#onDividerResize);
    this.removeEventListener(RESET_EVENT, this.#onDividerReset);
    this.removeEventListener(DRAG_START_EVENT, this.#onDragStart);
    this.removeEventListener(DRAG_END_EVENT, this.#onDragEnd);
    this.removeEventListener(CONSTRAINT_EVENT, this.#onConstraintChange);
    this.#resizeObserver?.disconnect();
    this.#resizeObserver = null;
  }

  attributeChangedCallback(
    name: string,
    oldValue: string | null,
    newValue: string | null,
  ): void {
    if (oldValue === newValue || !this.isConnected) {
      return;
    }
    if (name === 'orientation') {
      this.setOrientation(
        newValue === 'vertical' ? 'vertical' : 'horizontal',
      );
    } else if (name === 'auto-save' || name === 'storage-key') {
      if (this.#restoreAttempted && this.hasAttribute('auto-save')) {
        this.save();
      }
    }
  }

  // ---------------------------------------------------------------- public API

  get orientation(): Orientation {
    return this.#orientation;
  }

  get panels(): readonly SplitPanel[] {
    return this.#panels;
  }

  get states(): readonly PanelState[] {
    return this.#states;
  }

  get storageId(): string {
    const override = this.getAttribute('storage-key');
    if (override === 'none') {
      return '';
    }
    return override ?? this.id;
  }

  setOrientation(next: Orientation): void {
    if (next === this.#orientation) {
      return;
    }
    this.#orientation = next;
    this.setAttribute('orientation', next);
    this.#styleDividers();
    this.#syncPanelOrientation();
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    this.#emitChange();
  }

  /** Reset every panel to an even share of the current track space. */
  resetLayout(): void {
    const available = this.#availableSpace();
    const mins = this.#panels.map((panel) => panel.minSize);
    const sizes = distributeEvenly(available, mins);
    this.#states = this.#states.map((state, index) => ({
      ...state,
      size: sizes[index] ?? state.minSize,
    }));
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    this.#emitChange();
  }

  save(): StoredLayout | null {
    if (!this.storageId || this.#states.length === 0) {
      return null;
    }
    const layout: StoredLayout = {
      version: 1,
      orientation: this.#orientation,
      savedAt: new Date().toISOString(),
      panels: this.#states.map((state) => ({
        id: state.id,
        size: Math.round(state.size),
      })),
    };
    saveLayout(this.storageId, layout);
    this.#dirty = false;
    this.dispatchEvent(
      new CustomEvent('split-layout-saved', { bubbles: true, detail: layout }),
    );
    return layout;
  }

  load(): boolean {
    if (!this.storageId) {
      return false;
    }
    const stored = loadLayout(this.storageId);
    if (!stored) {
      return false;
    }
    this.#hydrate(stored);
    return true;
  }

  clearSavedLayout(): void {
    if (this.storageId) {
      clearLayout(this.storageId);
    }
  }

  // --------------------------------------------------------------- construction

  #buildLayout(): void {
    this.#panels = this.#collectPanels();
    this.#states = this.#panels.map((panel) => ({
      id: panel.panelId,
      size: 0,
      minSize: panel.minSize,
    }));
    this.#ensureDividers();
    this.#syncPanelOrientation();

    const stored = this.storageId ? loadLayout(this.storageId) : null;
    if (stored && this.#hydrate(stored, { silent: true })) {
      return;
    }
    this.#layoutEvenly();
  }

  #collectPanels(): SplitPanel[] {
    return Array.from(this.children).filter(
      (el): el is SplitPanel => el instanceof SplitPanel,
    );
  }

  #ensureDividers(): void {
    this.#dividers = [];
    for (let index = 0; index < this.#panels.length - 1; index += 1) {
      let divider = this.#findDividerAt(index);
      if (!divider) {
        divider = new SplitDivider();
        const anchor = this.#panels[index + 1];
        this.insertBefore(divider, anchor);
      }
      divider.index = index;
      this.#dividers.push(divider);
    }
    this.#styleDividers();
    this.#syncDividerLabels();
  }

  #styleDividers(): void {
    for (const divider of this.#dividers) {
      divider.setAttribute('orientation', this.#orientation);
      divider.style.flex = `0 0 ${DIVIDER_THICKNESS}px`;
      divider.style.alignSelf = 'stretch';
      if (this.#orientation === 'horizontal') {
        divider.style.width = `${DIVIDER_THICKNESS}px`;
        divider.style.removeProperty('height');
      } else {
        divider.style.height = `${DIVIDER_THICKNESS}px`;
        divider.style.removeProperty('width');
      }
    }
  }

  #syncPanelOrientation(): void {
    for (const panel of this.#panels) {
      panel.setAttribute('orientation', this.#orientation);
    }
  }

  #findDividerAt(index: number): SplitDivider | null {
    const existing = Array.from(
      this.children,
    ).filter((el): el is SplitDivider => el instanceof SplitDivider);
    return existing[index] ?? null;
  }

  #syncDividerLabels(): void {
    this.#dividers.forEach((divider, index) => {
      const leading = this.#labelFor(index);
      const trailing = this.#labelFor(index + 1);
      divider.setAdjacentLabels(leading, trailing);
    });
  }

  #labelFor(index: number): string {
    const panel = this.#panels[index];
    if (!panel) {
      return `panel ${index + 1}`;
    }
    return (
      panel.getAttribute('label') ??
      (panel.panelId || `panel ${index + 1}`)
    );
  }

  // ------------------------------------------------------------------ geometry

  #dividerSpace(): number {
    return this.#dividers.length * DIVIDER_THICKNESS;
  }

  #availableSpace(): number {
    const hostRect = this.getBoundingClientRect();
    const hostSize =
      this.#orientation === 'horizontal' ? hostRect.width : hostRect.height;
    return Math.max(0, hostSize - this.#dividerSpace());
  }

  #minTotal(): number {
    return this.#states.reduce((sum, state) => sum + state.minSize, 0);
  }

  /**
   * The track keeps an explicit min main-axis size equal to the sum of every
   * panel minimum plus the dividers. When the host shrinks below that size the
   * host's `overflow: auto` produces a scrollbar instead of squashing panels
   * below their minimums or overlapping them.
   */
  #updateTrackMinSize(): void {
    const track = this.shadowRoot?.querySelector('.track') as HTMLElement | null;
    if (!track) {
      return;
    }
    const min = this.#minTotal() + this.#dividerSpace();
    if (this.#orientation === 'horizontal') {
      track.style.minWidth = `${Math.ceil(min)}px`;
      track.style.minHeight = '100%';
    } else {
      track.style.minHeight = `${Math.ceil(min)}px`;
      track.style.minWidth = '100%';
    }
  }

  #layoutEvenly(): void {
    const available = this.#availableSpace();
    const mins = this.#states.map((state) => state.minSize);
    const sizes = distributeEvenly(available, mins);
    this.#states = this.#states.map((state, index) => ({
      ...state,
      size: sizes[index] ?? state.minSize,
    }));
    this.#lastAvailable = available;
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
  }

  #applyStates(states: readonly PanelState[]): void {
    states.forEach((state, index) => {
      const panel = this.#panels[index];
      if (panel) {
        panel.applySize(state.size, this.#orientation);
      }
    });
    this.#updateDividerValues();
  }

  #updateDividerValues(): void {
    this.#dividers.forEach((divider, index) => {
      const leading = this.#states[index];
      const trailing = this.#states[index + 1];
      if (!leading || !trailing) {
        return;
      }
      const unit = this.#orientation === 'horizontal' ? 'wide' : 'tall';
      divider.setValueText(
        `${this.#labelFor(index)} ${Math.round(leading.size)} pixels ${unit}, ` +
          `${this.#labelFor(index + 1)} ${Math.round(trailing.size)} pixels ${unit}`,
      );
    });
  }

  #hydrate(
    stored: StoredLayout,
    options: { silent?: boolean } = {},
  ): boolean {
    const byId = new Map(stored.panels.map((panel) => [panel.id, panel.size]));
    const everyPanelHasStoredSize = this.#states.every((state) =>
      byId.has(state.id),
    );
    if (!everyPanelHasStoredSize) {
      return false;
    }
    if (stored.orientation !== this.#orientation) {
      this.#orientation = stored.orientation;
      this.setAttribute('orientation', stored.orientation);
      this.#styleDividers();
      this.#syncPanelOrientation();
    }
    const available = this.#availableSpace();
    const rawSizes = this.#states.map(
      (state) => byId.get(state.id) ?? state.minSize,
    );
    const mins = this.#states.map((state) => state.minSize);
    const reconciled = reconcileSizes(rawSizes, mins, available);
    this.#states = this.#states.map((state, index) => ({
      ...state,
      size: reconciled[index] ?? state.minSize,
    }));
    this.#lastAvailable = available;
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    if (!options.silent) {
      this.#emitChange();
    }
    return true;
  }

  // ------------------------------------------------------------------- events

  #onDividerResize = (event: Event): void => {
    const custom = event as CustomEvent<{
      divider: SplitDivider;
      delta: number;
      dragging: boolean;
    }>;
    const divider = custom.detail.divider;
    const index = this.#dividers.indexOf(divider);
    if (index < 0) {
      return;
    }
    const leading = this.#states[index];
    const trailing = this.#states[index + 1];
    if (!leading || !trailing) {
      return;
    }
    const next = resizePair(leading, trailing, custom.detail.delta);
    this.#states[index] = { ...leading, size: next.leadingSize };
    this.#states[index + 1] = { ...trailing, size: next.trailingSize };
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    this.#markDirty(custom.detail.dragging);
  };

  #onDividerReset = (event: Event): void => {
    const custom = event as CustomEvent<{ divider: SplitDivider }>;
    const index = this.#dividers.indexOf(custom.detail.divider);
    if (index < 0) {
      return;
    }
    const leading = this.#states[index];
    const trailing = this.#states[index + 1];
    const total = leading.size + trailing.size;
    const share = total / 2;
    const leadingSize = clamp(
      share,
      leading.minSize,
      total - trailing.minSize,
    );
    this.#states[index] = { ...leading, size: leadingSize };
    this.#states[index + 1] = {
      ...trailing,
      size: total - leadingSize,
    };
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    this.#markDirty(false);
    this.dispatchEvent(
      new CustomEvent('split-divider-reset-done', {
        bubbles: true,
        detail: { index },
      }),
    );
  };

  #onDragStart = (): void => {
    document.documentElement.style.userSelect = 'none';
    document.documentElement.style.cursor =
      this.#orientation === 'horizontal' ? 'col-resize' : 'row-resize';
  };

  #onDragEnd = (): void => {
    document.documentElement.style.userSelect = '';
    document.documentElement.style.cursor = '';
    if (this.hasAttribute('auto-save')) {
      this.save();
    } else {
      this.#emitChange();
    }
  };

  #onConstraintChange = (): void => {
    this.#states = this.#states.map((state, index) => ({
      ...state,
      minSize: this.#panels[index]?.minSize ?? state.minSize,
    }));
    const available = this.#availableSpace();
    const sizes = reconcileSizes(
      this.#states.map((state) => state.size),
      this.#states.map((state) => state.minSize),
      available,
    );
    this.#states = this.#states.map((state, index) => ({
      ...state,
      size: sizes[index] ?? state.minSize,
    }));
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
    this.#emitChange();
  };

  #handleHostResize(): void {
    const available = this.#availableSpace();
    if (available === this.#lastAvailable) {
      return;
    }
    const currentTotal = this.#states.reduce((sum, state) => sum + state.size, 0);
    if (Math.abs(currentTotal - available) < 1 && available > this.#minTotal()) {
      this.#lastAvailable = available;
      return;
    }
    const sizes = reconcileSizes(
      this.#states.map((state) => state.size),
      this.#states.map((state) => state.minSize),
      available,
    );
    this.#states = this.#states.map((state, index) => ({
      ...state,
      size: sizes[index] ?? state.minSize,
    }));
    this.#lastAvailable = available;
    this.#applyStates(this.#states);
    this.#updateTrackMinSize();
  }

  #markDirty(dragging: boolean): void {
    this.#dirty = true;
    if (!dragging) {
      this.#emitChangeEvent();
      if (this.hasAttribute('auto-save')) {
        this.save();
      }
    }
  }

  #emitChange(): void {
    this.#dirty = true;
    this.#emitChangeEvent();
    if (this.hasAttribute('auto-save') && this.#dirty) {
      this.save();
    }
  }

  #emitChangeEvent(): void {
    const detail: WorkspaceLayoutDetail = {
      panels: this.#states.map((state) => ({ ...state })),
      orientation: this.#orientation,
    };
    this.dispatchEvent(
      new CustomEvent('split-layout-change', { bubbles: true, detail }),
    );
  }
}

declare global {
  interface HTMLElementTagNameMap {
    'split-workspace': SplitWorkspace;
  }
}
