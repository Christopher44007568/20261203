import '@testing-library/jest-dom/vitest';

if (!('requestAnimationFrame' in globalThis)) {
  Object.defineProperty(globalThis, 'requestAnimationFrame', {
    writable: true,
    value: (cb: FrameRequestCallback) => setTimeout(() => cb(performance.now()), 0),
  });
}

if (!('cancelAnimationFrame' in globalThis)) {
  Object.defineProperty(globalThis, 'cancelAnimationFrame', {
    writable: true,
    value: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
  });
}

const storeKey = 'comment-thread-state-v1';

export function resetPersistedState(): void {
  localStorage.removeItem(storeKey);
}
