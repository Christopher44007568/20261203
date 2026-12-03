export interface BrowserSnapshot {
  windowX: number;
  windowY: number;
  activeElement: HTMLElement | null;
  scrollPositions: Array<{
    element: HTMLElement;
    top: number;
    left: number;
  }>;
  bodyOverflow: string;
  bodyPaddingRight: string;
}

function getScrollableElements() {
  const candidates = document.querySelectorAll<HTMLElement>(
    "[data-scroll-preserve], .app-main, .preview-pages, .document-pages",
  );

  return Array.from(candidates).filter(
    (element) => element.scrollTop > 0 || element.scrollLeft > 0,
  );
}

export function captureBrowserState(): BrowserSnapshot {
  const active = document.activeElement;

  return {
    windowX: window.scrollX,
    windowY: window.scrollY,
    activeElement:
      active instanceof HTMLElement && active !== document.body ? active : null,
    scrollPositions: getScrollableElements().map((element) => ({
      element,
      top: element.scrollTop,
      left: element.scrollLeft,
    })),
    bodyOverflow: document.body.style.overflow,
    bodyPaddingRight: document.body.style.paddingRight,
  };
}

export function restoreBrowserState(snapshot: BrowserSnapshot | null) {
  if (!snapshot) return;

  document.body.style.overflow = snapshot.bodyOverflow;
  document.body.style.paddingRight = snapshot.bodyPaddingRight;
  window.scrollTo(snapshot.windowX, snapshot.windowY);

  snapshot.scrollPositions.forEach(({ element, top, left }) => {
    if (element.isConnected) {
      element.scrollTop = top;
      element.scrollLeft = left;
    }
  });

  requestAnimationFrame(() => {
    if (snapshot.activeElement?.isConnected) {
      snapshot.activeElement.focus({ preventScroll: true });
    }
  });
}

export function lockBodyScroll() {
  const scrollbarWidth = window.innerWidth - document.documentElement.clientWidth;
  document.body.style.overflow = "hidden";
  if (scrollbarWidth > 0) {
    document.body.style.paddingRight = `${scrollbarWidth}px`;
  }
}
