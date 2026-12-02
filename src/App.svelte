<script lang="ts">
  import { onMount } from 'svelte';
  import TransferPanel from './lib/components/TransferPanel.svelte';
  import TransferBar from './lib/components/TransferBar.svelte';
  import ToastHost from './lib/components/ToastHost.svelte';
  import HelpDialog from './lib/components/HelpDialog.svelte';
  import { store, type MoveSource } from './lib/transfer/store.svelte';

  let helpOpen = $state(false);
  let labOpen = $state(false);

  onMount(() => {
    void store.init();
  });

  const totalCount = $derived(store.projects.length);
  const leftCount = $derived(store.projectsOn('left').length);
  const rightCount = $derived(store.projectsOn('right').length);

  function sourceLabel(source: MoveSource): string {
    if (source === 'keyboard') return '键盘';
    if (source === 'drag') return '拖放';
    return '按钮';
  }

  function isTypingTarget(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;
    if (!element) return false;
    return (
      element.tagName === 'INPUT' ||
      element.tagName === 'TEXTAREA' ||
      element.tagName === 'SELECT' ||
      element.isContentEditable
    );
  }

  function onGlobalKeyDown(event: KeyboardEvent): void {
    const typing = isTypingTarget(event.target);
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z' && !typing) {
      if (store.busy) return;
      event.preventDefault();
      store.undo();
      return;
    }
    if (event.key === '?' && !typing) {
      helpOpen = !helpOpen;
      return;
    }
    if (event.key === 'Escape' && helpOpen) helpOpen = false;
  }

  function confirmReset(): void {
    if (window.confirm('确定重置为初始本地数据布局？本地保存的转移记录将被清除。')) {
      store.resetAll();
    }
  }
</script>

<svelte:window onkeydown={onGlobalKeyDown} />

<div class="app-shell">
  <header class="app-header">
    <div class="brand">
      <div class="brand-mark" aria-hidden="true">⇄</div>
      <div class="brand-text">
        <h1>双栏转移选择器</h1>
        <p>万级项目 · 分组 / 搜索 / 虚拟滚动 / 多选 · 键盘与拖放同一事务内核</p>
      </div>
    </div>

    <div class="header-stats" aria-label="数据统计">
      <div class="stat">
        <span class="stat-num">{totalCount.toLocaleString()}</span>
        <span class="stat-label">本地项目</span>
      </div>
      <div class="stat">
        <span class="stat-num stat-left">{leftCount.toLocaleString()}</span>
        <span class="stat-label">左栏候选</span>
      </div>
      <div class="stat">
        <span class="stat-num stat-right">{rightCount.toLocaleString()}</span>
        <span class="stat-label">右栏已选</span>
      </div>
    </div>

    <div class="header-actions">
      <div class="lab-wrap">
        <button
          type="button"
          class="header-btn"
          class:lab-active={labOpen || store.faultAlways}
          onclick={() => (labOpen = !labOpen)}
          aria-expanded={labOpen}
        >
          可靠性实验
          {#if store.faultAlways}<span class="lab-dot" aria-hidden="true"></span>{/if}
        </button>
        {#if labOpen}
          <div class="lab-backdrop" onclick={() => (labOpen = false)} role="presentation"></div>
          <div class="lab-panel" role="dialog" aria-label="可靠性故障注入">
            <h3>事务与回滚验证</h3>
            <p>
              开启故障后，批次在本地持久化阶段抛错，事务内核会回滚到批次前快照：
              选择与左右分布完全恢复，不产生重复或半完成状态。
            </p>
            <label class="lab-check">
              <input
                type="checkbox"
                checked={store.faultAlways}
                onchange={(event) => (store.faultAlways = event.currentTarget.checked)}
              />
              持续注入故障（每批都失败）
            </label>
            <div class="lab-actions">
              <button
                type="button"
                class="header-btn warn"
                onclick={() => {
                  store.armOneShotFault();
                  labOpen = false;
                }}
              >
                注入一次性故障
              </button>
              <button
                type="button"
                class="header-btn"
                onclick={() => {
                  store.faultAlways = false;
                  store.faultOnce = false;
                }}
              >
                关闭故障
              </button>
            </div>
            <p class="lab-hint">提示：注入后点击任意转移按钮或在列表中按 Enter，即可看到失败回滚提示。</p>
          </div>
        {/if}
      </div>

      <button
        type="button"
        class="header-btn"
        onclick={() => store.undo()}
        disabled={store.undoCount === 0 || store.busy}
        title="撤销最近一次转移（Ctrl/⌘+Z）"
      >
        撤销 <kbd>Ctrl+Z</kbd>
      </button>
      <button type="button" class="header-btn" onclick={confirmReset} disabled={store.busy}>
        重置数据
      </button>
      <button type="button" class="header-btn primary" onclick={() => (helpOpen = true)}>
        快捷键 <kbd>?</kbd>
      </button>
    </div>
  </header>

  <main class="workspace">
    <TransferPanel side="left" accent="#4f7cff" />
    <TransferBar />
    <TransferPanel side="right" accent="#0ea5a4" />
  </main>

  <footer class="status-bar">
    <span class={`status-dot ${store.busy ? 'is-busy' : ''}`} aria-hidden="true"></span>
    {#if store.busy}
      <span>正在执行批量转移事务…</span>
    {:else if store.lastResult}
      <span>
        最近转移：<strong>{store.lastResult.moved}</strong> 项 · {sourceLabel(store.lastResult.source)}
        · {store.lastResult.ok
          ? '已原子提交'
          : store.lastResult.rolledBack
            ? '失败并已回滚'
            : '校验未通过，未执行'}
      </span>
    {:else}
      <span>数据全部来自本地数据集 · 搜索/折叠不影响选择 · 批量转移原子提交</span>
    {/if}
    <span class="status-spacer"></span>
    <span class="status-tip">聚焦列表后按 <kbd>?</kbd> 查看快捷键</span>
  </footer>

  {#if !store.ready}
    <div class="loading-overlay" role="status" aria-live="polite">
      <div class="spinner" aria-hidden="true"></div>
      <p>正在从本地加载 {totalCount > 0 ? totalCount.toLocaleString() : '12,000'} 个项目…</p>
    </div>
  {/if}

  <ToastHost />
  <HelpDialog open={helpOpen} onClose={() => (helpOpen = false)} />
</div>

<style>
  .app-shell {
    height: 100dvh;
    display: flex;
    flex-direction: column;
    overflow: hidden;
    background:
      radial-gradient(1200px 500px at 12% -10%, rgba(79, 124, 255, 0.12), transparent 60%),
      radial-gradient(1000px 480px at 95% -12%, rgba(14, 165, 164, 0.12), transparent 60%),
      var(--app-bg);
  }

  .app-header {
    flex: none;
    display: flex;
    align-items: center;
    gap: 20px;
    padding: 12px 20px;
    border-bottom: 1px solid var(--border-soft);
    background: color-mix(in srgb, var(--surface) 82%, transparent);
    backdrop-filter: blur(10px);
    z-index: 20;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .brand-mark {
    width: 42px;
    height: 42px;
    flex: none;
    border-radius: 12px;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 22px;
    color: #fff;
    background: linear-gradient(135deg, #4f7cff, #0ea5a4);
    box-shadow: 0 8px 20px rgba(79, 124, 255, 0.35);
  }

  .brand-text h1 {
    margin: 0;
    font-size: 17px;
    font-weight: 800;
    color: var(--text-primary);
    letter-spacing: 0.01em;
  }

  .brand-text p {
    margin: 2px 0 0;
    font-size: 11.5px;
    color: var(--text-muted);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-stats {
    display: flex;
    gap: 18px;
    margin-left: auto;
  }

  .stat {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 1px;
    min-width: 64px;
  }

  .stat-num {
    font-size: 19px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
    color: var(--text-primary);
    line-height: 1.1;
  }

  .stat-left { color: var(--brand); }
  .stat-right { color: #0d9488; }

  .stat-label {
    font-size: 11px;
    color: var(--text-muted);
  }

  .header-actions {
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .header-btn {
    position: relative;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 34px;
    padding: 0 12px;
    border-radius: 9px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-secondary);
    font-size: 12.5px;
    font-weight: 600;
    cursor: pointer;
    white-space: nowrap;
    transition: all 0.14s ease;
  }

  .header-btn:hover:not(:disabled) {
    border-color: var(--brand);
    color: var(--brand);
  }

  .header-btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .header-btn.primary {
    background: linear-gradient(160deg, var(--brand), var(--brand-strong));
    border-color: transparent;
    color: #fff;
  }

  .header-btn.primary:hover {
    color: #fff;
    filter: brightness(1.06);
  }

  .header-btn.warn {
    border-color: #fca5a5;
    color: #b91c1c;
    background: #fef2f2;
  }

  .header-btn kbd {
    font-family: var(--mono);
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 5px;
    background: var(--border-soft);
    color: inherit;
    opacity: 0.85;
  }

  .header-btn.primary kbd {
    background: rgba(255, 255, 255, 0.22);
  }

  .lab-active {
    border-color: #dc2626 !important;
    color: #b91c1c !important;
    background: #fef2f2 !important;
  }

  .lab-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #dc2626;
    animation: pulse-dot 1.1s ease-in-out infinite;
  }

  @keyframes pulse-dot {
    50% { opacity: 0.35; }
  }

  .lab-wrap {
    position: relative;
  }

  .lab-backdrop {
    position: fixed;
    inset: 0;
    z-index: 30;
  }

  .lab-panel {
    position: absolute;
    top: calc(100% + 10px);
    right: 0;
    z-index: 31;
    width: 320px;
    padding: 16px;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--surface);
    box-shadow: 0 20px 50px rgba(15, 23, 42, 0.22);
    animation: lab-in 0.16s ease;
  }

  @keyframes lab-in {
    from { opacity: 0; transform: translateY(-6px); }
    to { opacity: 1; transform: none; }
  }

  .lab-panel h3 {
    margin: 0 0 6px;
    font-size: 14px;
    color: var(--text-primary);
  }

  .lab-panel p {
    margin: 0 0 10px;
    font-size: 12px;
    line-height: 1.6;
    color: var(--text-secondary);
  }

  .lab-check {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 12.5px;
    color: var(--text-primary);
    cursor: pointer;
    margin-bottom: 12px;
  }

  .lab-actions {
    display: flex;
    gap: 8px;
  }

  .lab-actions .header-btn {
    flex: 1;
    justify-content: center;
  }

  .lab-hint {
    margin-top: 10px !important;
    font-size: 11.5px !important;
    color: var(--text-muted) !important;
  }

  .workspace {
    flex: 1 1 auto;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 136px minmax(0, 1fr);
    gap: 14px;
    padding: 14px 18px 10px;
  }

  .status-bar {
    flex: none;
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 7px 20px;
    font-size: 11.5px;
    color: var(--text-muted);
    border-top: 1px solid var(--border-soft);
    background: var(--surface-alt);
  }

  .status-bar strong {
    color: var(--text-primary);
    font-variant-numeric: tabular-nums;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: #16a34a;
    flex: none;
  }

  .status-dot.is-busy {
    background: var(--brand);
    animation: pulse-dot 0.8s ease-in-out infinite;
  }

  .status-spacer { flex: 1; }

  .status-tip kbd {
    font-family: var(--mono);
    font-size: 10px;
    padding: 1px 5px;
    border-radius: 5px;
    border: 1px solid var(--border);
    background: var(--surface);
  }

  .loading-overlay {
    position: fixed;
    inset: 0;
    z-index: 100;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 16px;
    background: var(--app-bg);
    color: var(--text-secondary);
    font-size: 14px;
  }

  .spinner {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    border: 3px solid var(--border);
    border-top-color: var(--brand);
    animation: spin 0.8s linear infinite;
  }

  @keyframes spin {
    to { transform: rotate(360deg); }
  }

  @media (max-width: 1180px) {
    .brand-text p { display: none; }
    .header-stats { gap: 12px; }
    .stat { min-width: 52px; }
  }

  @media (max-width: 960px) {
    .app-shell {
      height: auto;
      min-height: 100dvh;
      overflow: visible;
    }

    .app-header { flex-wrap: wrap; }

    .header-stats {
      margin-left: 0;
      order: 3;
      width: 100%;
      justify-content: space-around;
    }

    .header-actions {
      margin-left: auto;
      flex-wrap: wrap;
      justify-content: flex-end;
    }

    .workspace {
      grid-template-columns: minmax(0, 1fr);
      grid-template-rows: 72vh auto 72vh;
      overflow: visible;
    }

    .status-tip { display: none; }
  }
</style>
