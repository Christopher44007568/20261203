import '@testing-library/jest-dom/vitest';

// jsdom 未实现 scrollIntoView，组件在跳转后会调用它把当前差异滚入视口。
if (typeof Element !== 'undefined' && !Element.prototype.scrollIntoView) {
  Element.prototype.scrollIntoView = function scrollIntoView() {
    /* no-op for tests */
  };
}

// jsdom 不支持 matchMedia，部分样式/逻辑可能间接用到。
if (typeof window !== 'undefined' && !window.matchMedia) {
  window.matchMedia = ((query: string) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: () => {},
    removeListener: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  })) as unknown as typeof window.matchMedia;
}
