import { beforeEach, describe, expect, it } from 'vitest';
import '../src/components/recovery-center.js';
import type { CleanupCandidate, DraftSession } from '../src/types.js';

function makeSession(overrides: Partial<DraftSession> = {}): DraftSession {
  const now = Date.now();
  return {
    id: 's1',
    title: '周报草稿',
    content: '已提交正文',
    pendingInput: '未提交段落',
    filter: '',
    filterMode: 'all',
    lastFocus: now,
    updatedAt: now,
    createdAt: now - 1000,
    versions: [],
    ...overrides,
  };
}

describe('recovery-center 组件', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
  });

  it('渲染草稿卡片并展示未提交输入与最后焦点', async () => {
    const element = document.createElement('recovery-center') as HTMLElement & {
      sessions: DraftSession[];
      candidates: CleanupCandidate[];
      totalBytes: number;
      limitBytes: number;
      now: number;
      updateComplete: Promise<unknown>;
    };
    element.sessions = [makeSession()];
    element.candidates = [];
    element.totalBytes = 128;
    element.limitBytes = 1024;
    element.now = Date.now();
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.textContent).toContain('周报草稿');
    expect(element.shadowRoot?.textContent).toContain('未提交 5 字');
    expect(element.shadowRoot?.textContent).toContain('最后焦点');
  });

  it('点击恢复与丢弃会派发对应事件', async () => {
    const element = document.createElement('recovery-center') as HTMLElement & {
      sessions: DraftSession[];
      candidates: CleanupCandidate[];
      totalBytes: number;
      limitBytes: number;
      now: number;
      updateComplete: Promise<unknown>;
    };
    element.sessions = [makeSession()];
    element.candidates = [];
    element.totalBytes = 128;
    element.limitBytes = 1024;
    element.now = Date.now();
    document.body.append(element);
    await element.updateComplete;

    const events: Array<{ name: string; detail: unknown }> = [];
    element.addEventListener('open-session', (event) =>
      events.push({ name: 'open-session', detail: (event as CustomEvent).detail }),
    );
    element.addEventListener('discard-session', (event) =>
      events.push({ name: 'discard-session', detail: (event as CustomEvent).detail }),
    );

    const buttons = element.shadowRoot?.querySelectorAll('button') ?? [];
    const restore = [...buttons].find((button) => button.textContent?.includes('恢复'));
    const discard = [...buttons].find((button) => button.textContent?.includes('丢弃'));
    restore?.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));
    discard?.dispatchEvent(new MouseEvent('click', { bubbles: true, composed: true }));

    expect(events.map((event) => event.name)).toEqual(['open-session', 'discard-session']);
    expect(events[0].detail).toEqual({ id: 's1' });
  });

  it('超限时展示清理候选入口', async () => {
    const element = document.createElement('recovery-center') as HTMLElement & {
      sessions: DraftSession[];
      candidates: CleanupCandidate[];
      overLimit: boolean;
      totalBytes: number;
      limitBytes: number;
      now: number;
      updateComplete: Promise<unknown>;
    };
    element.sessions = [makeSession()];
    element.candidates = [
      { id: 's1', title: '周报草稿', bytes: 200, updatedAt: Date.now(), reason: '占用 200 字节' },
    ];
    element.overLimit = true;
    element.totalBytes = 2048;
    element.limitBytes = 1024;
    element.now = Date.now();
    document.body.append(element);
    await element.updateComplete;

    expect(element.shadowRoot?.textContent).toContain('已超过本地存储上限');
    expect(element.shadowRoot?.textContent).toContain('查看清理候选（1）');
  });
});
