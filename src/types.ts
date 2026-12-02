/** Shared types for the layout-memory system. */

/** A named breakpoint range, evaluated against viewport or container width. */
export interface BreakpointDef {
  /** Unique id, e.g. "xs" | "sm" | "md" | "lg". */
  id: string;
  /** Inclusive minimum width in CSS pixels. */
  min: number;
  /** Exclusive maximum width in CSS pixels; Infinity for the top range. */
  max: number;
}

export type Orientation = "portrait" | "landscape";

/** Per-panel user customization, all optional so defaults layer underneath. */
export interface PanelState {
  /** Flex-basis percentage (0-100) chosen by the user via drag handle. */
  sizePct?: number;
  /** Whether the user collapsed this panel. */
  collapsed?: boolean;
  /** User-defined order among siblings. */
  order?: number;
  /** Scroll offsets of the panel's inner scroll container. */
  scrollTop?: number;
  scrollLeft?: number;
}

/** Zoom state captured for a breakpoint. */
export interface ZoomState {
  /** User-preferred content zoom factor for this breakpoint (1 = 100%). */
  userZoom: number;
  /** Last observed browser zoom (devicePixelRatio bucket). */
  browserZoom: number;
}

/** Everything remembered for one breakpoint of one layout. */
export interface LayoutSnapshot {
  version: 1;
  breakpoint: string;
  orientation: Orientation;
  zoom: ZoomState;
  panels: Record<string, PanelState>;
  updatedAt: number;
}

/** Default layout declared by the page author (attribute-parsed). */
export interface PanelDefault {
  name: string;
  sizePct: number;
  collapsed: boolean;
  order: number;
  /** Hide this panel when the active container breakpoint is below this id. */
  hideBelow?: string;
}
