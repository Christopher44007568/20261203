import assert from "node:assert/strict";
import { test, before } from "node:test";
import { JSDOM } from "jsdom";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost/",
  pretendToBeVisual: true,
});

// --- Browser API shims jsdom lacks ---
class RO {
  static instances = [];
  constructor(cb) { this.cb = cb; RO.instances.push(this); }
  observe() {}
  unobserve() {}
  disconnect() {}
  trigger() { this.cb([], this); }
}
dom.window.ResizeObserver = RO;
globalThis.ResizeObserver = RO;
dom.window.matchMedia = (q) => ({
  matches: false,
  media: q,
  addEventListener() {},
  removeEventListener() {},
});
dom.window.matchMedia && (globalThis.matchMedia = dom.window.matchMedia);

for (const key of ["window", "document", "HTMLElement", "customElements", "CustomEvent", "Node"]) {
  globalThis[key] = dom.window[key];
}
globalThis.requestAnimationFrame = (cb) => setTimeout(cb, 0);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
dom.window.requestAnimationFrame = globalThis.requestAnimationFrame;
dom.window.cancelAnimationFrame = globalThis.cancelAnimationFrame;

const { LmLayout } = await import("../dist/lm-layout.js");
await import("../dist/lm-panel.js");

const { document } = dom.window;

function setViewport(width, height) {
  Object.defineProperty(dom.window, "innerWidth", { value: width, configurable: true });
  Object.defineProperty(dom.window, "innerHeight", { value: height, configurable: true });
}

function setHostWidth(layout, width) {
  layout.getBoundingClientRect = () => ({
    width, height: 400, left: 0, top: 0, right: width, bottom: 400, x: 0, y: 0,
    toJSON: () => ({}),
  });
}

function build() {
  document.body.innerHTML = `
    <lm-layout layout-id="t">
      <lm-panel name="nav" size="20" hide-below="sm"><button id="navBtn">n</button></lm-panel>
      <lm-panel name="main" size="60"><button id="mainBtn">m</button></lm-panel>
      <lm-panel name="aside" size="20" hide-below="md"><button id="asideBtn">a</button></lm-panel>
    </lm-layout>`;
  return document.querySelector("lm-layout");
}

const tick = () => new Promise((r) => setTimeout(r, 5));

before(() => setViewport(1280, 800));

test("layout applies defaults and conceals panels hidden by breakpoint", async () => {
  const layout = build();
  setHostWidth(layout, 1280);
  document.body.appendChild(layout);
  await tick();
  assert.equal(layout.activeBreakpoint, "lg");
  const aside = document.querySelector('lm-panel[name="aside"]');
  assert.equal(aside.hasAttribute("hidden"), false);

  // Shrink container below "md": aside (hide-below="md") must be concealed.
  setHostWidth(layout, 700);
  RO.instances.at(-1).trigger();
  await tick();
  assert.equal(layout.activeBreakpoint, "sm");
  assert.equal(aside.hasAttribute("hidden"), true);
  assert.equal(aside.hasAttribute("inert"), true);
  layout.remove();
});

test("focus is evacuated from a panel that becomes hidden", async () => {
  const layout = build();
  setHostWidth(layout, 1280);
  document.body.appendChild(layout);
  await tick();
  const asideBtn = document.getElementById("asideBtn");
  asideBtn.focus();
  assert.equal(document.activeElement, asideBtn);

  setHostWidth(layout, 700);
  RO.instances.at(-1).trigger();
  await tick();
  const aside = document.querySelector('lm-panel[name="aside"]');
  assert.equal(aside.contains(document.activeElement), false);
  layout.remove();
});

test("per-breakpoint memory: sizes persist per breakpoint, reset is isolated", async () => {
  const layout = build();
  setHostWidth(layout, 1280);
  document.body.appendChild(layout);
  await tick();

  // Customize on lg.
  layout.dispatchEvent(new dom.window.CustomEvent("lm-panel-resize", {
    bubbles: true, detail: { name: "main", sizePct: 70 },
  }));
  // Switch to sm, customize differently.
  setHostWidth(layout, 700);
  RO.instances.at(-1).trigger();
  await tick();
  layout.dispatchEvent(new dom.window.CustomEvent("lm-panel-resize", {
    bubbles: true, detail: { name: "main", sizePct: 55 },
  }));

  // Back to lg: 70% restored.
  setHostWidth(layout, 1280);
  RO.instances.at(-1).trigger();
  await tick();
  const main = document.querySelector('lm-panel[name="main"]');
  assert.match(main.style.flex, /70%/);

  // Reset lg only; sm memory must survive.
  layout.resetBreakpoint("lg");
  await tick();
  assert.doesNotMatch(main.style.flex, /70%/);
  setHostWidth(layout, 700);
  RO.instances.at(-1).trigger();
  await tick();
  assert.match(main.style.flex, /55%/);
  layout.remove();
});

test("user zoom persists per breakpoint and reapplies on return", async () => {
  const layout = build();
  setHostWidth(layout, 1280);
  document.body.appendChild(layout);
  await tick();
  layout.setZoom(1.4);
  assert.equal(layout.style.getPropertyValue("--lm-user-zoom"), "1.4");

  setHostWidth(layout, 700);
  RO.instances.at(-1).trigger();
  await tick();
  assert.equal(layout.style.getPropertyValue("--lm-user-zoom"), "1");

  setHostWidth(layout, 1280);
  RO.instances.at(-1).trigger();
  await tick();
  assert.equal(layout.style.getPropertyValue("--lm-user-zoom"), "1.4");
  layout.remove();
});

test("LmLayout export exists", () => {
  assert.equal(typeof LmLayout, "function");
});
