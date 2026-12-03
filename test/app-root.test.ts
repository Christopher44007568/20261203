import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import '../src/app-root.js';

type AppRootElement = HTMLElement & {
  updateComplete: Promise<unknown>;
  shadowRoot: ShadowRoot;
};

describe('app-root 集成流程', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  async function mount(): Promise<AppRootElement> {
    const element = document.createElement('app-root') as AppRootElement;
    document.body.append(element);
    await element.updateComplete;
    await element.updateComplete;
    return element;
  }

  function clickButton(root: ShadowRoot | HTMLElement, label: string): HTMLButtonElement {
    const button = [...root.querySelectorAll('button')].find((item) =>
      item.textContent?.includes(label),
    ) as HTMLButtonElement | undefined;
    if (!button) throw new Error(`未找到按钮: ${label}`);
    button.click();
    return button;
  }

  it('新建会话、保存草稿、恢复旧版本并回退', async () => {
    const app = await mount();

    clickButton(app.shadowRoot, '新建编辑会话');
    await app.updateComplete;

    const editor = app.shadowRoot.querySelector('session-editor')!;
    const textarea = editor.shadowRoot?.querySelector('textarea')!;
    textarea.value = '第一版';
    textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await app.updateComplete;
    clickButton(editor.shadowRoot!, '提交并生成版本');
    await app.updateComplete;

    textarea.value = '第二版';
    textarea.dispatchEvent(new Event('input', { bubbles: true, composed: true }));
    await app.updateComplete;
    clickButton(editor.shadowRoot!, '提交并生成版本');
    await app.updateComplete;

    const restoreButtons = [...editor.shadowRoot!.querySelectorAll('button')].filter((button) =>
      button.textContent?.includes('恢复此版本'),
    );
    expect(restoreButtons.length).toBeGreaterThan(0);
    restoreButtons.at(-1)!.click();
    await app.updateComplete;

    const refreshedEditor = app.shadowRoot.querySelector('session-editor')!;
    expect(refreshedEditor.shadowRoot?.textContent).toContain('撤销最近一次恢复');
    clickButton(refreshedEditor.shadowRoot!, '撤销最近一次恢复');
    await app.updateComplete;

    const finalEditor = app.shadowRoot.querySelector('session-editor')!;
    const stored = JSON.parse(localStorage.getItem('draft-recovery-center:v1')!);
    expect(stored.sessions[0].content).toBe('第二版');
    expect(finalEditor).toBeTruthy();
  });

  it('丢弃一个会话后其它草稿仍然保留', async () => {
    const app = await mount();
    clickButton(app.shadowRoot, '新建编辑会话');
    await app.updateComplete;
    clickButton(app.shadowRoot, '新建编辑会话');
    await app.updateComplete;

    const confirmSpy = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const recovery = app.shadowRoot.querySelector('recovery-center')!;
    const discardButtons = [...recovery.shadowRoot!.querySelectorAll('button')].filter((button) =>
      button.textContent?.includes('丢弃'),
    );
    expect(discardButtons).toHaveLength(2);
    discardButtons[0].click();
    await app.updateComplete;

    const stored = JSON.parse(localStorage.getItem('draft-recovery-center:v1')!);
    expect(stored.sessions).toHaveLength(1);
    confirmSpy.mockRestore();
  });
});
