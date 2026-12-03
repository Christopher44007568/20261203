/**
 * 焦点管理辅助：
 * 路由切换 / 错误面板出现 / 恢复成功后，把焦点移动到预期的容器，
 * 避免键盘用户停留在已卸载的链接或丢失焦点。
 */

export const MAIN_CONTENT_ID = 'main-content';
export const ERROR_PANEL_SELECTOR = '[data-error-panel]';

/** 让任意元素可被程序化聚焦并聚焦它；返回是否成功。 */
export function focusElement(element: HTMLElement | null | undefined): boolean {
  if (!element || typeof element.focus !== 'function') return false;
  if (!element.hasAttribute('tabindex')) {
    element.setAttribute('tabindex', '-1');
  }
  try {
    element.focus({ preventScroll: false });
    return document.activeElement === element;
  } catch {
    try {
      element.focus();
      return true;
    } catch {
      return false;
    }
  }
}

/** 聚焦路由主内容区（路由切换完成或开始时调用）。 */
export function focusMainContent(): boolean {
  return focusElement(document.getElementById(MAIN_CONTENT_ID) as HTMLElement | null);
}

/** 聚焦当前错误面板根节点。 */
export function focusErrorPanel(root?: HTMLElement | null): boolean {
  const panel = root ?? (document.querySelector(ERROR_PANEL_SELECTOR) as HTMLElement | null);
  return focusElement(panel);
}

/** 读取当前聚焦元素的可访问名称（测试 / 调试用）。 */
export function activeElementDescription(): string {
  const el = document.activeElement;
  if (!el || el === document.body) return 'body';
  const htmlEl = el as HTMLElement;
  return (
    htmlEl.getAttribute('aria-label') ||
    htmlEl.textContent?.trim().slice(0, 40) ||
    htmlEl.tagName.toLowerCase()
  );
}
