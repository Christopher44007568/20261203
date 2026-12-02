import assert from "node:assert/strict";
import { test } from "node:test";
import { LayoutStore, snapshotKey, emptySnapshot } from "../dist/storage.js";
import {
  DEFAULT_BREAKPOINTS,
  resolveBreakpoint,
  breakpointRank,
  browserZoomBucket,
  orientationOf,
} from "../dist/breakpoints.js";

function memBackend() {
  const map = new Map();
  return {
    map,
    getItem: (k) => map.get(k) ?? null,
    setItem: (k, v) => void map.set(k, v),
    removeItem: (k) => void map.delete(k),
  };
}

test("per-breakpoint keys are isolated", () => {
  assert.notEqual(snapshotKey("app", "md"), snapshotKey("app", "lg"));
  assert.notEqual(snapshotKey("app", "md"), snapshotKey("other", "md"));
});

test("reset of one breakpoint leaves others intact", () => {
  const backend = memBackend();
  const store = new LayoutStore("app", backend);
  store.mergePanel("md", "landscape", "side", { sizePct: 30 });
  store.mergePanel("lg", "landscape", "side", { sizePct: 45 });
  store.mergeZoom("lg", "landscape", { userZoom: 1.5 });

  store.reset("md");

  assert.deepEqual(store.load("md", "landscape").panels, {});
  const lg = store.load("lg", "landscape");
  assert.equal(lg.panels.side.sizePct, 45);
  assert.equal(lg.zoom.userZoom, 1.5);
  assert.equal(backend.map.has(snapshotKey("app", "md")), false);
  assert.equal(backend.map.has(snapshotKey("app", "lg")), true);
});

test("resetAll only clears known breakpoints of this layout", () => {
  const backend = memBackend();
  const a = new LayoutStore("a", backend);
  const b = new LayoutStore("b", backend);
  a.mergePanel("md", "landscape", "p", { collapsed: true });
  b.mergePanel("md", "landscape", "p", { collapsed: true });
  a.resetAll(["xs", "sm", "md", "lg"]);
  assert.deepEqual(a.load("md", "landscape").panels, {});
  assert.equal(b.load("md", "landscape").panels.p.collapsed, true);
});

test("corrupt or mismatched snapshots fall back to empty", () => {
  const backend = memBackend();
  backend.map.set(snapshotKey("app", "md"), "{not json");
  const store = new LayoutStore("app", backend);
  assert.deepEqual(store.load("md", "portrait"), emptySnapshot("md", "portrait"));
  backend.map.set(
    snapshotKey("app", "md"),
    JSON.stringify({ ...emptySnapshot("lg", "portrait") }),
  );
  assert.deepEqual(store.load("md", "portrait"), emptySnapshot("md", "portrait"));
});

test("panel and zoom merges accumulate without clobbering", () => {
  const store = new LayoutStore("app", memBackend());
  store.mergePanel("md", "landscape", "side", { sizePct: 30 });
  store.mergePanel("md", "landscape", "side", { scrollTop: 120 });
  const snap = store.load("md", "landscape");
  assert.equal(snap.panels.side.sizePct, 30);
  assert.equal(snap.panels.side.scrollTop, 120);
});

test("breakpoint resolution covers edges and container widths", () => {
  assert.equal(resolveBreakpoint(0).id, "xs");
  assert.equal(resolveBreakpoint(599).id, "xs");
  assert.equal(resolveBreakpoint(600).id, "sm");
  assert.equal(resolveBreakpoint(1199).id, "md");
  assert.equal(resolveBreakpoint(1200).id, "lg");
  assert.equal(resolveBreakpoint(10000).id, "lg");
  assert.equal(breakpointRank("sm", DEFAULT_BREAKPOINTS), 1);
  assert.equal(breakpointRank("nope", DEFAULT_BREAKPOINTS), -1);
});

test("orientation and zoom buckets", () => {
  assert.equal(orientationOf(390, 844), "portrait");
  assert.equal(orientationOf(844, 390), "landscape");
  assert.equal(browserZoomBucket(1.0), 1);
  assert.equal(browserZoomBucket(1.26), 1.25);
  assert.equal(browserZoomBucket(1.13), 1.25);
});
