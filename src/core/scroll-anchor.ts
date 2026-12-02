/**
 * 渐进替换 / 重试前后保持滚动锚点。
 *
 * 记录锚点元素相对视口的位置，DOM 替换完成后按同一引用（或等价的新节点）
 * 恢复滚动偏移，避免内容高度变化导致页面跳动。
 */

export interface ScrollAnchorSnapshot {
  element: Element;
  offsetTop: number;
  scrollRoot: Element | Window;
  rootScrollTop: number;
}

function getScrollTop(root: Element | Window): number {
  return root instanceof Window ? root.scrollY : root.scrollTop;
}

function rectOf(target: Element | Window): DOMRect | { top: number; height: number } {
  if (target instanceof Window) {
    return { top: 0, height: target.innerHeight };
  }
  if (typeof target.getBoundingClientRect === "function") {
    return target.getBoundingClientRect();
  }
  return { top: 0, height: 0 };
}

function scrollBy(root: Element | Window, delta: number): void {
  if (root instanceof Window) {
    root.scrollTo({ top: root.scrollY + delta });
  } else {
    root.scrollTop = root.scrollTop + delta;
  }
}

/**
 * 在 DOM 变更前捕获锚点。优先使用用户指定元素，否则取视口内
 * 最靠近顶部的可见元素。
 */
export function captureScrollAnchor(
  scope: ParentNode,
  preferred?: Element | null,
  scrollRoot: Element | Window = window
): ScrollAnchorSnapshot | null {
  const element =
    preferred instanceof Element && preferred.isConnected
      ? preferred
      : findAnchorElement(scope, scrollRoot);

  if (!element) {
    return null;
  }

  const rootRect = rectOf(scrollRoot);

  return {
    element,
    offsetTop: element.getBoundingClientRect().top - rootRect.top,
    scrollRoot,
    rootScrollTop: getScrollTop(scrollRoot)
  };
}

/**
 * DOM 变更后恢复锚点。replacement 用于原节点已被替换的场景
 * （例如骨架 li 被真实 li 替换）。
 */
export function restoreScrollAnchor(
  snapshot: ScrollAnchorSnapshot | null,
  replacement?: Element | null
): void {
  if (!snapshot) {
    return;
  }
  const element =
    replacement instanceof Element && replacement.isConnected
      ? replacement
      : snapshot.element.isConnected
        ? snapshot.element
        : null;
  if (!element) {
    return;
  }

  const rootRect = rectOf(snapshot.scrollRoot);

  const currentOffset = element.getBoundingClientRect().top - rootRect.top;
  const delta = currentOffset - snapshot.offsetTop;
  if (delta !== 0) {
    scrollBy(snapshot.scrollRoot, delta);
  }
}

function findAnchorElement(
  scope: ParentNode,
  scrollRoot: Element | Window
): Element | null {
  const rootRect = rectOf(scrollRoot);
  const rootTop = rootRect.top;
  const rootHeight = rootRect.height;

  const candidates =
    scope instanceof Document
      ? Array.from(scope.querySelectorAll<HTMLElement>("body *"))
      : Array.from(scope.querySelectorAll<HTMLElement>("*"));

  let best: Element | null = null;
  let bestDistance = Number.POSITIVE_INFINITY;

  for (const candidate of candidates) {
    if (typeof candidate.getBoundingClientRect !== "function") {
      continue;
    }
    const rect = candidate.getBoundingClientRect();
    if (rect.height === 0 || rect.width === 0) {
      continue;
    }
    const top = rect.top - rootTop;
    if (top < 0 || top >= rootHeight) {
      continue;
    }
    if (top < bestDistance) {
      bestDistance = top;
      best = candidate;
    }
  }

  return best;
}
