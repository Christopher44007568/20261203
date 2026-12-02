import type { LayoutSnapshot, Orientation, PanelState, ZoomState } from "./types.js";

/**
 * Storage abstraction so the store is testable outside the browser
 * and so all configuration stays local by default.
 */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const PREFIX = "lm:v1";

/** Build the isolated storage key for one breakpoint of one layout. */
export function snapshotKey(layoutId: string, breakpoint: string): string {
  return `${PREFIX}:${layoutId}:${breakpoint}`;
}

export function emptySnapshot(breakpoint: string, orientation: Orientation): LayoutSnapshot {
  return {
    version: 1,
    breakpoint,
    orientation,
    zoom: { userZoom: 1, browserZoom: 1 },
    panels: {},
    updatedAt: 0,
  };
}

/**
 * Per-layout, per-breakpoint persistent store.
 * Each breakpoint gets its own key, so resetting one never touches others.
 */
export class LayoutStore {
  constructor(
    private readonly layoutId: string,
    private readonly backend: KeyValueStorage,
  ) {}

  load(breakpoint: string, orientation: Orientation): LayoutSnapshot {
    const raw = this.backend.getItem(snapshotKey(this.layoutId, breakpoint));
    if (!raw) return emptySnapshot(breakpoint, orientation);
    try {
      const parsed = JSON.parse(raw) as LayoutSnapshot;
      if (parsed.version !== 1 || parsed.breakpoint !== breakpoint) {
        return emptySnapshot(breakpoint, orientation);
      }
      return parsed;
    } catch {
      return emptySnapshot(breakpoint, orientation);
    }
  }

  save(snapshot: LayoutSnapshot): void {
    snapshot.updatedAt = Date.now();
    this.backend.setItem(
      snapshotKey(this.layoutId, snapshot.breakpoint),
      JSON.stringify(snapshot),
    );
  }

  /** Reset exactly one breakpoint; other breakpoints are untouched. */
  reset(breakpoint: string): void {
    this.backend.removeItem(snapshotKey(this.layoutId, breakpoint));
  }

  resetAll(breakpoints: readonly string[]): void {
    for (const bp of breakpoints) this.reset(bp);
  }

  mergePanel(breakpoint: string, orientation: Orientation, name: string, patch: PanelState): LayoutSnapshot {
    const snap = this.load(breakpoint, orientation);
    snap.panels[name] = { ...snap.panels[name], ...patch };
    this.save(snap);
    return snap;
  }

  mergeZoom(breakpoint: string, orientation: Orientation, patch: Partial<ZoomState>): LayoutSnapshot {
    const snap = this.load(breakpoint, orientation);
    snap.zoom = { ...snap.zoom, ...patch };
    this.save(snap);
    return snap;
  }
}

/** Resolve the default local backend, falling back to memory when unavailable. */
export function defaultBackend(): KeyValueStorage {
  try {
    const probe = `${PREFIX}:probe`;
    window.localStorage.setItem(probe, "1");
    window.localStorage.removeItem(probe);
    return window.localStorage;
  } catch {
    const map = new Map<string, string>();
    return {
      getItem: (k) => map.get(k) ?? null,
      setItem: (k, v) => void map.set(k, v),
      removeItem: (k) => void map.delete(k),
    };
  }
}
