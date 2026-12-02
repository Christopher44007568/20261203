import type { Action } from 'svelte/action';

/** textarea 随内容自动撑高，进而触发行高变化（用于验证滚动锚定）。 */
export const autoResize: Action<HTMLTextAreaElement> = (node) => {
  const resize = () => {
    node.style.height = 'auto';
    node.style.height = `${node.scrollHeight}px`;
  };
  resize();
  node.addEventListener('input', resize);
  return {
    update() {
      resize();
    },
    destroy() {
      node.removeEventListener('input', resize);
    },
  };
};
