import {
  BreakpointWatcher,
  DEFAULT_BREAKPOINTS,
  breakpointRank,
  type EnvironmentSample,
} from "./breakpoints.js";
import { FocusGuard } from "./focus-guard.js";
import { LayoutStore, defaultBackend, type KeyValueStorage } from "./storage.js";
import type { BreakpointDef, LayoutSnapshot, PanelState } from "./types.js";
import type { LmPanel } from "./lm-panel.js";

const layoutStyles = document.createElement("template");
layoutStyles.innerHTML = `
  <style>
    :host { display: flex; flex-direction: row; width: 100%; height: 100%; min-height: 0; }
    :host([axis="y"]) { flex-direction: column; }
    ::slotted(lm-panel) { min-width: 0; }
  </style>
  <slot></slot>
`;

/**
 * <lm-layout> — orchestrates panels, breakpoints, persistence and focus safety.
 *
 * Attributes:
 *  - layout-id:   required; namespaces every stored snapshot.
 *  - breakpoints: optional "id:min,id:min,..." list (last runs to Infinity).
 *  - axis:        "x" (default) or "y".
 *
 * API: resetBreakpoint(id?), resetAll(), setZoom(factor), activeBreakpoint.
 * Events: lm-breakpoint-change, lm-layout-applied, lm-layout-reset.
 */
export class LmLayout extends HTMLElement {
  private store!: LayoutStore;
  private watcher!: BreakpointWatcher;
  private guard!: FocusGuard;
  private defs: readonly BreakpointDef[] = DEFAULT_BREAKPOINTS;
  private activeBp = "";
  private snapshot: LayoutSnapshot | null = null;
  private scrollSaveTimer = 0;

  static create(layoutId: string, backend?: KeyValueStorage): LmLayout {
    const el = document.createElement("lm-layout") as LmLayout;
    el.setAttribute("layout-id", layoutId);
    if (backend) el.backend = backend;
    return el;
  }

  /** Test hook: inject a storage backend before connecting. */
  backend?: KeyValueStorage;

  connectedCallback(): void {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).appendChild(layoutStyles.content.cloneNode(true));
    }
    const layoutId = this.getAttribute("layout-id") ?? "default";
    this.defs = this.parseDefs();
    this.store = new LayoutStore(layoutId, this.backend ?? defaultBackend());
    this.guard = new FocusGuard(this);
    this.watcher = new BreakpointWatcher(this, this.defs, (s) => this.onEnvironment(s));
    this.addEventListener("lm-panel-toggle", this.onToggle as EventListener);
    this.addEventListener("lm-panel-resize", this.onResize as EventListener);
    this.addEventListener("lm-panel-scroll", this.onScroll as EventListener);
    this.watcher.start();
    // During HTML parsing, connectedCallback fires before child panels are
    // upgraded; re-apply once they are ready.
    customElements.whenDefined("lm-panel").then(() => this.apply());
  }

  disconnectedCallback(): void {
    this.watcher?.stop();
  }

  get activeBreakpoint(): string {
    return this.activeBp;
  }

  /** Reset exactly one breakpoint (default: the active one). Others keep their memory. */
  resetBreakpoint(id?: string): void {
    const target = id ?? this.activeBp;
    this.store.reset(target);
    if (target === this.activeBp && this.snapshot) {
      this.snapshot = this.store.load(this.activeBp, this.snapshot.orientation);
      this.apply();
    }
    this.dispatchEvent(new CustomEvent("lm-layout-reset", { detail: { breakpoint: target } }));
  }

  resetAll(): void {
    this.store.resetAll(this.defs.map((d) => d.id));
    if (this.snapshot) {
      this.snapshot = this.store.load(this.activeBp, this.snapshot.orientation);
      this.apply();
    }
    this.dispatchEvent(new CustomEvent("lm-layout-reset", { detail: { breakpoint: "*" } }));
  }

  /** Persist a user zoom preference for the active breakpoint and apply it. */
  setZoom(factor: number): void {
    if (!this.snapshot) return;
    const clamped = Math.min(3, Math.max(0.5, factor));
    this.snapshot = this.store.mergeZoom(this.activeBp, this.snapshot.orientation, {
      userZoom: clamped,
    });
    this.applyZoom(clamped);
  }

  private parseDefs(): readonly BreakpointDef[] {
    const raw = this.getAttribute("breakpoints");
    if (!raw) return DEFAULT_BREAKPOINTS;
    const mins = raw.split(",").map((part) => {
      const [id, min] = part.split(":");
      return { id: id!.trim(), min: Number(min) };
    });
    return mins.map((m, i) => ({
      id: m.id,
      min: m.min,
      max: i + 1 < mins.length ? mins[i + 1]!.min : Infinity,
    }));
  }

  private panels(): LmPanel[] {
    return Array.from(this.querySelectorAll<LmPanel>("lm-panel"));
  }

  private onEnvironment(sample: EnvironmentSample): void {
    const next = sample.containerBp.id;
    const changed = next !== this.activeBp;
    if (changed && this.snapshot) this.captureScrollIntoSnapshot();
    this.activeBp = next;
    this.snapshot = this.store.load(next, sample.orientation);
    this.snapshot = this.store.mergeZoom(next, sample.orientation, {
      browserZoom: sample.browserZoom,
    });
    this.apply();
    if (changed) {
      this.dispatchEvent(
        new CustomEvent("lm-breakpoint-change", {
          detail: { breakpoint: next, viewport: sample.viewportBp.id, orientation: sample.orientation },
        }),
      );
    }
  }

  /** Merge defaults + remembered state, then reflect it onto every panel. */
  private apply(): void {
    if (!this.snapshot) return;
    const snap = this.snapshot;
    const rank = breakpointRank(this.activeBp, this.defs);
    const visible: LmPanel[] = [];
    for (const panel of this.panels()) {
      if (typeof panel.defaults !== "object") continue; // not upgraded yet
      const d = panel.defaults;
      const mem: PanelState = snap.panels[d.name] ?? {};
      const sizePct = mem.sizePct ?? d.sizePct;
      const collapsed = mem.collapsed ?? d.collapsed;
      const order = mem.order ?? d.order;
      const hiddenByBp = d.hideBelow !== undefined &&
        breakpointRank(d.hideBelow, this.defs) > rank;

      panel.style.order = String(order);
      panel.style.flex = sizePct > 0 ? `0 0 ${sizePct}%` : "1 1 auto";
      panel.applyCollapsed(collapsed);

      if (hiddenByBp || collapsed) {
        this.guard.conceal(panel);
      } else {
        this.guard.reveal(panel);
        visible.push(panel);
        const scroller = panel.scroller;
        if (scroller && mem.scrollTop !== undefined) {
          scroller.scrollTop = mem.scrollTop;
          scroller.scrollLeft = mem.scrollLeft ?? 0;
        }
      }
    }
    visible.forEach((p, i) => p.toggleAttribute("data-last", i === visible.length - 1));
    this.applyZoom(snap.zoom.userZoom);
    // After visibility flips, make sure focus did not end up in a hidden panel.
    requestAnimationFrame(() => this.guard.audit());
    this.dispatchEvent(
      new CustomEvent("lm-layout-applied", { detail: { breakpoint: this.activeBp } }),
    );
  }

  private applyZoom(factor: number): void {
    this.style.setProperty("--lm-user-zoom", String(factor));
    this.style.setProperty("zoom", String(factor));
  }

  private captureScrollIntoSnapshot(): void {
    if (!this.snapshot) return;
    for (const panel of this.panels()) {
      const scroller = panel.scroller;
      if (!scroller) continue;
      const name = panel.panelName;
      const prev = this.snapshot.panels[name] ?? {};
      this.snapshot.panels[name] = {
        ...prev,
        scrollTop: scroller.scrollTop,
        scrollLeft: scroller.scrollLeft,
      };
    }
    this.store.save(this.snapshot);
  }

  private onToggle = (e: CustomEvent<{ name: string; collapsed: boolean }>): void => {
    if (!this.snapshot) return;
    this.snapshot = this.store.mergePanel(this.activeBp, this.snapshot.orientation, e.detail.name, {
      collapsed: e.detail.collapsed,
    });
    this.apply();
  };

  private onResize = (e: CustomEvent<{ name: string; sizePct: number }>): void => {
    if (!this.snapshot) return;
    this.snapshot = this.store.mergePanel(this.activeBp, this.snapshot.orientation, e.detail.name, {
      sizePct: e.detail.sizePct,
    });
    const panel = this.panels().find((p) => p.panelName === e.detail.name);
    if (panel) panel.style.flex = `0 0 ${e.detail.sizePct}%`;
  };

  private onScroll = (e: CustomEvent<{ name: string; scrollTop: number; scrollLeft: number }>): void => {
    if (!this.snapshot) return;
    const { name, scrollTop, scrollLeft } = e.detail;
    const prev = this.snapshot.panels[name] ?? {};
    this.snapshot.panels[name] = { ...prev, scrollTop, scrollLeft };
    window.clearTimeout(this.scrollSaveTimer);
    this.scrollSaveTimer = window.setTimeout(() => {
      if (this.snapshot) this.store.save(this.snapshot);
    }, 150);
  };
}

customElements.define("lm-layout", LmLayout);
