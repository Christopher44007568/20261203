import { describe, expect, it } from "vitest";
import { captureScrollAnchor, restoreScrollAnchor } from "../src/core/scroll-anchor.js";

function stubRect(element: Element, top: number, height = 20): void {
  element.getBoundingClientRect = () =>
    ({ top, height, width: 100, left: 0, right: 100, bottom: top + height }) as DOMRect;
}

describe("scroll anchor", () => {
  it("DOM 变更高了时，恢复锚点相对视口的位置", () => {
    const root = document.createElement("div");
    const before = document.createElement("p");
    root.append(before);
    document.body.append(root);

    root.scrollTop = 300;
    root.getBoundingClientRect = () =>
      ({ top: 0, height: 400, width: 300, left: 0, right: 300, bottom: 400 }) as DOMRect;
    stubRect(before, 120);

    const snapshot = captureScrollAnchor(root, before, root);
    expect(snapshot).not.toBeNull();

    const inserted = document.createElement("div");
    root.prepend(inserted);
    stubRect(inserted, 0, 80);
    stubRect(before, 200);

    restoreScrollAnchor(snapshot!);
    expect(root.scrollTop).toBe(380);
  });

  it("原节点被替换时可通过 replacement 恢复", () => {
    const root = document.createElement("div");
    const oldNode = document.createElement("span");
    root.append(oldNode);
    document.body.append(root);

    root.scrollTop = 100;
    root.getBoundingClientRect = () =>
      ({ top: 0, height: 400, width: 300, left: 0, right: 300, bottom: 400 }) as DOMRect;
    stubRect(oldNode, 60);

    const snapshot = captureScrollAnchor(root, oldNode, root);
    oldNode.remove();

    const newNode = document.createElement("span");
    root.append(newNode);
    stubRect(newNode, 140);

    restoreScrollAnchor(snapshot!, newNode);
    expect(root.scrollTop).toBe(180);
  });

  it("没有可见锚点时返回 null，恢复过程安全跳过", () => {
    const root = document.createElement("div");
    document.body.append(root);
    root.getBoundingClientRect = () =>
      ({ top: 0, height: 400, width: 300, left: 0, right: 300, bottom: 400 }) as DOMRect;

    const snapshot = captureScrollAnchor(root, null, root);
    expect(snapshot).toBeNull();
  });
});
