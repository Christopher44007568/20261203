import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mount, type VueWrapper } from '@vue/test-utils';
import { nextTick } from 'vue';
import App from '../App.vue';
import { store } from '../core/store';

describe('面板 UI 关键交互', () => {
  let wrapper: VueWrapper;

  beforeEach(() => {
    store.resetForTest();
    wrapper = mount(App);
  });

  afterEach(() => {
    wrapper.unmount();
  });

  it('关闭父开关后子开关禁用且保留原选择，恢复后还原，入口同步标注原因', async () => {
    const parentToggle = wrapper.find('[data-testid="flag-toggle-dashboard_base"]');
    const childToggle = wrapper.find('[data-testid="flag-toggle-pdf_export"]');
    const entryCard = wrapper.find('[data-testid="entry-entry-pdf-export"]');

    expect((parentToggle.element as HTMLButtonElement).disabled).toBe(false);
    expect((childToggle.element as HTMLButtonElement).disabled).toBe(false);
    expect(entryCard.attributes('data-available')).toBe('true');

    // 关闭父开关「看板数据底座」
    await parentToggle.trigger('click');

    expect(store.state.overrides.global.dashboard_base).toBe(false);
    expect((childToggle.element as HTMLButtonElement).disabled).toBe(true);
    expect(childToggle.attributes('aria-checked')).toBe('true');
    expect(childToggle.attributes('data-raw-value')).toBe('true');
    expect(childToggle.attributes('data-blocked')).toBe('true');

    const preserved = wrapper.find('[data-testid="flag-preserved-pdf_export"]');
    expect(preserved.exists()).toBe(true);
    expect(preserved.text()).toContain('已保留你的原选择「开启」');

    const reason = wrapper.find('[data-testid="entry-reason-entry-pdf-export"]');
    expect(reason.exists()).toBe(true);
    expect(reason.text()).toContain('看板数据底座');
    expect(entryCard.attributes('data-available')).toBe('false');

    // 恢复父开关
    await parentToggle.trigger('click');
    expect(store.state.overrides.global.dashboard_base).toBe(true);

    expect((childToggle.element as HTMLButtonElement).disabled).toBe(false);
    expect(childToggle.attributes('aria-checked')).toBe('true');
    expect(childToggle.attributes('data-raw-value')).toBe('true');
    expect(wrapper.find('[data-testid="entry-entry-pdf-export"]').attributes('data-available')).toBe('true');
  });

  it('依赖锁定时入口经回退开关保持可用，回退也关闭后入口不可用', async () => {
    await wrapper.find('[data-testid="flag-toggle-engine_core"]').trigger('click');

    const aiEntry = wrapper.find('[data-testid="entry-entry-ai-chat"]');
    expect(aiEntry.attributes('data-available')).toBe('true');
    expect(wrapper.find('[data-testid="entry-state-entry-ai-chat"]').text()).toContain('回退通道可用');
    expect(wrapper.find('[data-testid="entry-reason-entry-ai-chat"]').attributes('title')).toContain(
      '经典对话',
    );
    expect(wrapper.find('[data-testid="fallback-chip-ai_chat"]').exists()).toBe(true);

    // 回退开关也关闭
    await wrapper.find('[data-testid="flag-toggle-legacy_chat"]').trigger('click');
    expect(wrapper.find('[data-testid="entry-entry-ai-chat"]').attributes('data-available')).toBe('false');
    expect(wrapper.find('[data-testid="entry-reason-entry-ai-chat"]').text()).toContain('智能引擎核心');
  });

  it('导入冲突弹窗逐项决策：采用导入后写入并关闭弹窗', async () => {
    store.state.overrides.global.ai_chat = true;
    store.openImportDialog();

    const payload = JSON.stringify({
      app: 'nebula-local-flag-panel',
      version: 1,
      exportedAt: new Date().toISOString(),
      activeScope: 'global',
      overrides: {
        global: { ai_chat: false, pdf_export: true },
        project: {},
        user: {},
      },
    });
    const file = new File([payload], 'conflict.json', { type: 'application/json' });
    await store.handleImportFile(file);
    await nextTick();

    const dialog = wrapper.find('[data-testid="import-dialog"]');
    expect(dialog.exists()).toBe(true);
    const conflictRow = wrapper.find('[data-testid="conflict-row-global__ai_chat"]');
    expect(conflictRow.exists()).toBe(true);
    expect(conflictRow.text()).toContain('本地值');

    await wrapper.find('[data-testid="conflict-use-global__ai_chat"]').trigger('click');
    expect(
      wrapper.find('[data-testid="conflict-use-global__ai_chat"]').attributes('aria-pressed'),
    ).toBe('true');

    await wrapper.find('[data-testid="import-apply"]').trigger('click');

    expect(store.state.overrides.global.ai_chat).toBe(false);
    expect(store.state.overrides.global.pdf_export).toBe(true);
    expect(store.state.importOpen).toBe(false);
    expect(wrapper.find('[data-testid="import-dialog"]').exists()).toBe(false);

    // 结果已持久化
    const raw = window.localStorage.getItem('nebula-local-flag-panel:v1');
    expect(raw).toContain('"ai_chat":false');
  });

  it('作用域标签切换后计数与激活态正确', async () => {
    const userTab = wrapper.find('[data-testid="scope-tab-user"]');
    await userTab.trigger('click');
    expect(store.state.activeScope).toBe('user');
    expect(userTab.attributes('aria-pressed')).toBe('true');

    await wrapper.find('[data-testid="flag-toggle-ai_chat"]').trigger('click');
    expect(store.state.overrides.user.ai_chat).toBe(false);
    expect(wrapper.find('[data-testid="scope-count-user"]').text()).toBe('1');
    expect(wrapper.find('[data-testid="scope-count-global"]').text()).toBe('0');
  });
});
