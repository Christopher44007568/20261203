<script lang="ts">
  import { onMount } from 'svelte';
  import Icon from './Icon.svelte';
  import { focusElement } from '../lib/a11y/focus';
  import { ERROR_KIND_META, formatErrorDetails, type ErrorKind } from '../lib/errors/types';
  import type { ErrorView } from '../lib/router/types';

  let {
    view,
    onRetry,
    onBack,
    onHome,
    onReload,
  }: {
    view: ErrorView;
    onRetry: () => void;
    onBack: () => void;
    onHome: () => void;
    onReload: () => void;
  } = $props();

  const iconForKind: Record<ErrorKind, 'module' | 'shield' | 'notfound' | 'alert'> = {
    'module-load': 'module',
    forbidden: 'shield',
    'not-found': 'notfound',
    unknown: 'alert',
  };

  const meta = $derived(ERROR_KIND_META[view.error.kind]);
  const exhausted = $derived(view.exhausted);

  let panelEl: HTMLElement | null = $state(null);
  let reloadBtnEl: HTMLButtonElement | null = $state(null);

  onMount(() => {
    focusElement(panelEl);
  });

  // 重试封顶时把焦点送到“重新加载整个应用”，保证键盘用户有明确下一步。
  $effect(() => {
    if (exhausted) {
      queueMicrotask(() => reloadBtnEl?.focus());
    }
  });

  function handleRetry() {
    if (view.retrying || view.exhausted) return;
    onRetry();
  }
</script>

<section
  bind:this={panelEl}
  class="error-panel"
  data-error-panel
  data-kind={view.error.kind}
  data-retries={view.retriesUsed}
  data-exhausted={exhausted ? 'true' : 'false'}
  tabindex="-1"
  role="alert"
  aria-labelledby="error-title"
>
  <div class="error-icon" aria-hidden="true">
    <Icon name={iconForKind[view.error.kind]} size={30} strokeWidth={1.8} />
  </div>

  <div class="error-body">
    <div class="error-kind-row">
      <span class={`tag error-kind-label tag-${view.error.kind}`}>{meta.label}</span>
      {#if view.error.status !== undefined}
        <span class="tag tag-unknown">HTTP {view.error.status}</span>
      {/if}
      {#if view.error.details.injected === true}
        <span class="tag tag-module">故障注入演示</span>
      {/if}
    </div>

    <h1 id="error-title">{meta.title}</h1>
    <p class="error-message">{view.error.message}</p>
    <p class="error-description">{meta.description}</p>

    {#if view.error.kind === 'forbidden'}
      <div class="inline-note">
        <Icon name="shield" size={18} />
        <span>演示环境可在页头把身份切换为「管理员」，然后点击「重试」重新校验权限。</span>
      </div>
    {/if}

    <ul class="error-context" aria-label="错误上下文">
      <li>路由：{view.url}</li>
      <li>分类：{meta.label}</li>
      <li>重试：{view.retriesUsed}/{view.maxRetries}</li>
    </ul>

    {#if view.retrying}
      <div class="retry-status" role="status" aria-live="polite">
        <span class="spinner" aria-hidden="true"></span>
        <span>正在重新加载失败模块，页面框架与其他内容保持不变…</span>
      </div>
    {/if}

    {#if exhausted}
      <p class="cap-note" role="note">
        已连续重试 {view.maxRetries} 次仍未恢复，为避免无限循环已停止重试。
        可重新加载整个应用（用于发版后分片失效等场景），或回退 / 回到首页。
      </p>
    {/if}

    <div class="error-actions">
      <button
        type="button"
        class="btn btn-primary"
        data-action="retry"
        aria-disabled={view.retrying || exhausted ? 'true' : undefined}
        aria-busy={view.retrying}
        onclick={handleRetry}
      >
        {#if view.retrying}
          <span class="spinner" aria-hidden="true"></span>
          <span>正在重试…</span>
        {:else if exhausted}
          <Icon name="retry" size={17} />
          <span>重试次数已用完（{view.retriesUsed}/{view.maxRetries}）</span>
        {:else}
          <Icon name="retry" size={17} />
          <span>
            重试{view.retriesUsed > 0 ? `（剩余 ${view.maxRetries - view.retriesUsed} 次）` : ''}
          </span>
        {/if}
      </button>

      {#if exhausted}
        <button
          type="button"
          class="btn btn-primary"
          data-action="reload-app"
          bind:this={reloadBtnEl}
          onclick={onReload}
        >
          <Icon name="reload" size={17} />
          <span>重新加载整个应用</span>
        </button>
      {/if}

      <button type="button" class="btn" data-action="back" onclick={onBack}>
        <Icon name="back" size={17} />
        <span>回退</span>
      </button>

      <button type="button" class="btn btn-ghost" data-action="home" onclick={onHome}>
        <Icon name="home" size={17} />
        <span>回到首页</span>
      </button>
    </div>

    <details class="tech-details">
      <summary>技术详情（{view.error.name}）</summary>
      <pre>{formatErrorDetails(view.error)}</pre>
    </details>
  </div>
</section>
