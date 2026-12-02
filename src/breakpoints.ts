import type { BreakpointDef, Orientation } from "./types.js";

export const DEFAULT_BREAKPOINTS: readonly BreakpointDef[] = [
  { id: "xs", min: 0, max: 600 },
  { id: "sm", min: 600, max: 900 },
  { id: "md", min: 900, max: 1200 },
  { id: "lg", min: 1200, max: Infinity },
];

/** Find the breakpoint containing `width`. Falls back to the nearest range. */
export function resolveBreakpoint(
  width: number,
  defs: readonly BreakpointDef[] = DEFAULT_BREAKPOINTS,
): BreakpointDef {
  for (const def of defs) {
    if (width >= def.min && width < def.max) return def;
  }
  const last = defs[defs.length - 1];
  const first = defs[0];
  if (!first || !last) throw new Error("breakpoint list is empty");
  return width < first.min ? first : last;
}

/** Rank of a breakpoint id within the ordered definition list (-1 if unknown). */
export function breakpointRank(id: string, defs: readonly BreakpointDef[]): number {
  return defs.findIndex((d) => d.id === id);
}

export function orientationOf(width: number, height: number): Orientation {
  return height > width ? "portrait" : "landscape";
}

/** Bucket browser zoom so tiny DPR jitter does not thrash stored state. */
export function browserZoomBucket(dpr: number): number {
  return Math.round(dpr * 4) / 4;
}

export interface EnvironmentSample {
  viewportBp: BreakpointDef;
  containerBp: BreakpointDef;
  orientation: Orientation;
  browserZoom: number;
}

/**
 * Watches viewport media queries, container size (ResizeObserver),
 * orientation and browser zoom, emitting a sample whenever any input moves
 * to a new bucket. Container breakpoint wins for panel visibility, which is
 * what makes nested embedding behave like a device switch.
 */
export class BreakpointWatcher {
  private readonly ro: ResizeObserver;
  private readonly media: MediaQueryList[];
  private zoomRaf = 0;
  private lastKey = "";

  constructor(
    private readonly host: HTMLElement,
    private readonly defs: readonly BreakpointDef[],
    private readonly emit: (sample: EnvironmentSample) => void,
  ) {
    this.ro = new ResizeObserver(() => this.sample());
    this.media = this.defs.map((d) =>
      window.matchMedia(
        `(min-width: ${d.min}px)${d.max === Infinity ? "" : ` and (max-width: ${d.max - 0.02}px)`}`,
      ),
    );
  }

  start(): void {
    this.ro.observe(this.host);
    for (const m of this.media) m.addEventListener("change", this.sample);
    window.addEventListener("orientationchange", this.sample);
    window.visualViewport?.addEventListener("resize", this.sample);
    this.watchZoom();
    this.sample();
  }

  stop(): void {
    this.ro.disconnect();
    for (const m of this.media) m.removeEventListener("change", this.sample);
    window.removeEventListener("orientationchange", this.sample);
    window.visualViewport?.removeEventListener("resize", this.sample);
    cancelAnimationFrame(this.zoomRaf);
  }

  /** devicePixelRatio changes have no event; poll per-frame while it shifts. */
  private watchZoom = (): void => {
    const dpr = window.devicePixelRatio || 1;
    if (browserZoomBucket(dpr) !== browserZoomBucket(this.lastDpr)) {
      this.lastDpr = dpr;
      this.sample();
    }
    this.zoomRaf = requestAnimationFrame(this.watchZoom);
  };

  private lastDpr = 1;

  private sample = (): void => {
    const rect = this.host.getBoundingClientRect();
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sample: EnvironmentSample = {
      viewportBp: resolveBreakpoint(vw, this.defs),
      containerBp: resolveBreakpoint(Math.round(rect.width), this.defs),
      orientation: orientationOf(vw, vh),
      browserZoom: browserZoomBucket(window.devicePixelRatio || 1),
    };
    const key = `${sample.viewportBp.id}|${sample.containerBp.id}|${sample.orientation}|${sample.browserZoom}`;
    if (key === this.lastKey) return;
    this.lastKey = key;
    this.emit(sample);
  };
}
