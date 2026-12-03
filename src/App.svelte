<script lang="ts">
  import { onMount } from 'svelte';
  import AppShell from './components/AppShell.svelte';
  import ErrorPanel from './components/ErrorPanel.svelte';
  import RouteLoading from './components/RouteLoading.svelte';
  import { router } from './lib/router/router.svelte';
  import { focusMainContent } from './lib/a11y/focus';

  onMount(() => {
    router.start();
  });

  // 状态落定后同步文档标题，并把焦点送到主内容区；
  // 错误态的焦点由 ErrorPanel 挂载时自行管理，这里不抢占。
  $effect(() => {
    const state = router.state;
    if (state.kind === 'ready') {
      document.title = state.route.title;
      focusMainContent();
    } else if (state.kind === 'error') {
      document.title = `路由错误 · ${state.error.kind} · RouteGuard`;
    } else if (state.route) {
      document.title = `${state.route.title.split(' · ')[0]}加载中…`;
    }
  });
</script>

<AppShell>
  {#if router.state.kind === 'loading'}
    <RouteLoading view={router.state} />
  {:else if router.state.kind === 'error'}
    <ErrorPanel
      view={router.state}
      onRetry={() => router.retry()}
      onBack={() => router.goBack()}
      onHome={() => router.goHome()}
      onReload={() => router.reloadApp()}
    />
  {:else}
    {@const Page = router.state.Component}
    <Page data={router.state.data} params={router.state.params} />
  {/if}
</AppShell>
