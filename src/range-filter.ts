import { createScale, type Scale, type ScaleType } from './scale.js';
import { computeBins } from './histogram.js';
import {
  INVALID,
  effectiveRange,
  normalizeSelection,
  parseBound,
  selectionEquals,
  type Domain,
  type Selection,
} from './model.js';

const BIN_COUNT = 48;

const template = document.createElement('template');
template.innerHTML = `
<style>
  :host { display: block; font: 13px/1.4 system-ui, sans-serif; --accent: #3b82f6; }
  .head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px; }
  .label { font-weight: 600; }
  .reset { border: 0; background: none; cursor: pointer; color: #94a3b8; font-size: 14px; padding: 0 4px; }
  .reset:hover { color: #475569; }
  .plot { position: relative; height: 64px; }
  .bars { position: absolute; inset: 0 0 14px 0; display: flex; align-items: flex-end; gap: 1px; }
  .bar { flex: 1; background: #cbd5e1; border-radius: 1px 1px 0 0; min-height: 1px; }
  .bar.in { background: var(--accent); }
  .track { position: absolute; left: 0; right: 0; bottom: 5px; height: 4px; background: #e2e8f0; border-radius: 2px; }
  .fill { position: absolute; top: 0; bottom: 0; background: var(--accent); border-radius: 2px; }
  .handle {
    position: absolute; top: 50%; width: 14px; height: 14px; border-radius: 50%;
    background: #fff; border: 2px solid var(--accent); transform: translate(-50%, -50%);
    cursor: grab; touch-action: none; z-index: 1;
  }
  .handle:active { cursor: grabbing; }
  .handle:focus-visible { outline: 2px solid #93c5fd; outline-offset: 1px; }
  .inputs { display: flex; align-items: center; gap: 6px; margin-top: 6px; }
  .inputs input {
    width: 0; flex: 1; padding: 3px 6px; font: inherit; box-sizing: border-box;
    border: 1px solid #cbd5e1; border-radius: 4px;
  }
  .inputs input:focus { outline: 2px solid #93c5fd; outline-offset: -1px; }
  .sep { color: #94a3b8; }
  .ticks { position: relative; height: 14px; margin-top: 2px; color: #94a3b8; font-size: 10px; }
  .tick { position: absolute; transform: translateX(-50%); white-space: nowrap; }
</style>
<div class="head"><span class="label"></span><button class="reset" title="清除筛选" type="button">&times;</button></div>
<div class="plot">
  <div class="bars"></div>
  <div class="track">
    <div class="fill"></div>
    <div class="handle lo" tabindex="0" role="slider" aria-label="下限"></div>
    <div class="handle hi" tabindex="0" role="slider" aria-label="上限"></div>
  </div>
</div>
<div class="inputs">
  <input class="lo" inputmode="decimal" aria-label="最小值" />
  <span class="sep">&ndash;</span>
  <input class="hi" inputmode="decimal" aria-label="最大值" />
</div>
<div class="ticks"></div>
`;

export type CommitSource = 'drag' | 'input' | 'url' | 'api';

export class RangeFilter extends HTMLElement {
  static observedAttributes = ['scale', 'integer', 'label', 'param'];

  private domain: Domain = { min: 0, max: 1 };
  private values: readonly number[] = [];
  private scale: Scale = createScale('linear', 0, 1);
  private sel: Selection = { lo: null, hi: null };

  private barsEl: HTMLElement;
  private fillEl: HTMLElement;
  private loHandle: HTMLElement;
  private hiHandle: HTMLElement;
  private loInput: HTMLInputElement;
  private hiInput: HTMLInputElement;
  private ticksEl: HTMLElement;

  constructor() {
    super();
    const root = this.attachShadow({ mode: 'open' });
    root.appendChild(template.content.cloneNode(true));
    this.barsEl = root.querySelector('.bars')!;
    this.fillEl = root.querySelector('.fill')!;
    this.loHandle = root.querySelector('.handle.lo')!;
    this.hiHandle = root.querySelector('.handle.hi')!;
    this.loInput = root.querySelector('input.lo')!;
    this.hiInput = root.querySelector('input.hi')!;
    this.ticksEl = root.querySelector('.ticks')!;
    root.querySelector('.reset')!.addEventListener('click', () => {
      this.commit({ lo: null, hi: null }, 'api');
    });
    this.wireDrag(this.loHandle, 'lo');
    this.wireDrag(this.hiHandle, 'hi');
    this.wireInput(this.loInput, 'lo');
    this.wireInput(this.hiInput, 'hi');
  }

  connectedCallback(): void {
    (this.shadowRoot!.querySelector('.label') as HTMLElement).textContent =
      this.getAttribute('label') ?? this.paramName;
    this.rebuildScale();
    this.render();
  }

  attributeChangedCallback(): void {
    if (this.isConnected) {
      this.rebuildScale();
      this.commit(this.sel, 'api');
    }
  }

  get paramName(): string {
    return this.getAttribute('param') ?? this.id ?? '';
  }

  get integer(): boolean {
    return this.hasAttribute('integer');
  }

  get selection(): Selection {
    return { ...this.sel };
  }

  set selection(sel: Selection) {
    this.commit(sel, 'api');
  }

  /** Provide the domain and the (full, unfiltered) values for this field. */
  setData(domain: Domain, values: readonly number[]): void {
    this.domain = domain;
    this.values = values;
    this.rebuildScale();
    this.commit(this.sel, 'api');
  }

  /** Cross-filter hook: replace the values shown in the histogram. */
  setFilteredValues(values: readonly number[]): void {
    this.values = values;
    this.renderBars();
  }

  /**
   * The single entry point for every mutation — drag, text input, URL
   * restore and programmatic sets all normalize through here, so they are
   * guaranteed to land on the same interval.
   */
  commit(raw: Selection, source: CommitSource): void {
    const next = normalizeSelection(raw, this.domain, { integer: this.integer });
    const changed = !selectionEquals(next, this.sel);
    this.sel = next;
    this.render();
    if (changed) {
      this.dispatchEvent(
        new CustomEvent('range-change', {
          detail: { source, selection: this.selection },
          bubbles: true,
          composed: true,
        }),
      );
    }
  }

  private rebuildScale(): void {
    const type = (this.getAttribute('scale') ?? 'linear') as ScaleType;
    this.scale = createScale(type, this.domain.min, this.domain.max);
  }

  private format(value: number): string {
    return this.integer ? String(Math.round(value)) : String(Number(value.toPrecision(6)));
  }

  private render(): void {
    this.renderBars();
    const eff = effectiveRange(this.sel, this.domain);
    const loPos = this.scale.toPos(eff.lo) * 100;
    const hiPos = this.scale.toPos(eff.hi) * 100;
    this.fillEl.style.left = `${loPos}%`;
    this.fillEl.style.width = `${hiPos - loPos}%`;
    this.loHandle.style.left = `${loPos}%`;
    this.hiHandle.style.left = `${hiPos}%`;
    this.loHandle.setAttribute('aria-valuenow', this.format(eff.lo));
    this.hiHandle.setAttribute('aria-valuenow', this.format(eff.hi));
    // Never clobber the text of the input the user is currently editing.
    if (this.shadowRoot!.activeElement !== this.loInput) {
      this.loInput.value = this.sel.lo === null ? '' : this.format(this.sel.lo);
    }
    if (this.shadowRoot!.activeElement !== this.hiInput) {
      this.hiInput.value = this.sel.hi === null ? '' : this.format(this.sel.hi);
    }
    this.loInput.placeholder = this.format(this.domain.min);
    this.hiInput.placeholder = this.format(this.domain.max);
    this.renderTicks();
  }

  private renderBars(): void {
    const bins = computeBins(this.values, this.scale, BIN_COUNT);
    const peak = Math.max(1, ...bins);
    const eff = effectiveRange(this.sel, this.domain);
    const loPos = this.scale.toPos(eff.lo);
    const hiPos = this.scale.toPos(eff.hi);
    const frag = document.createDocumentFragment();
    bins.forEach((count, i) => {
      const bar = document.createElement('div');
      bar.className = 'bar';
      bar.style.height = `${(count / peak) * 100}%`;
      const mid = (i + 0.5) / BIN_COUNT;
      if (mid >= loPos && mid <= hiPos) bar.classList.add('in');
      frag.appendChild(bar);
    });
    this.barsEl.replaceChildren(frag);
  }

  private renderTicks(): void {
    const frag = document.createDocumentFragment();
    for (const t of this.scale.ticks(5)) {
      const el = document.createElement('span');
      el.className = 'tick';
      el.style.left = `${this.scale.toPos(t) * 100}%`;
      el.textContent = this.format(t);
      frag.appendChild(el);
    }
    this.ticksEl.replaceChildren(frag);
  }

  private wireDrag(handle: HTMLElement, side: 'lo' | 'hi'): void {
    handle.addEventListener('pointerdown', (e) => {
      handle.setPointerCapture(e.pointerId);
      e.preventDefault();
    });
    handle.addEventListener('pointermove', (e) => {
      if (!handle.hasPointerCapture(e.pointerId)) return;
      const rect = handle.parentElement!.getBoundingClientRect();
      const pos = (e.clientX - rect.left) / rect.width;
      const value = this.scale.fromPos(pos);
      const eff = effectiveRange(this.sel, this.domain);
      // Clamp against the opposite handle so dragging cannot invert.
      const next: Selection =
        side === 'lo'
          ? { lo: Math.min(value, eff.hi), hi: this.sel.hi }
          : { lo: this.sel.lo, hi: Math.max(value, eff.lo) };
      this.commit(next, 'drag');
    });
    handle.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      const eff = effectiveRange(this.sel, this.domain);
      const span = this.domain.max - this.domain.min;
      const step = (this.integer ? 1 : span / 100) * (e.key === 'ArrowLeft' ? -1 : 1);
      const next: Selection =
        side === 'lo' ? { lo: eff.lo + step, hi: this.sel.hi } : { lo: this.sel.lo, hi: eff.hi + step };
      this.commit(next, 'drag');
    });
  }

  private wireInput(input: HTMLInputElement, side: 'lo' | 'hi'): void {
    input.addEventListener('change', () => {
      const parsed = parseBound(input.value);
      if (parsed === INVALID) {
        // Recovery: restore the canonical text of the current selection.
        const cur = side === 'lo' ? this.sel.lo : this.sel.hi;
        input.value = cur === null ? '' : this.format(cur);
        return;
      }
      // parsed === null means the user cleared the side: open-ended.
      // A typed "0" arrives as the number 0 and is kept as a real bound.
      this.commit(side === 'lo' ? { lo: parsed, hi: this.sel.hi } : { lo: this.sel.lo, hi: parsed }, 'input');
    });
  }
}

customElements.define('range-filter', RangeFilter);
