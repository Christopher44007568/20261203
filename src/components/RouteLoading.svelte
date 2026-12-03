<script lang="ts">
  import type { LoadingView } from '../lib/router/types';

  let { view }: { view: LoadingView } = $props();

  const phaseText = $derived(
    view.phase === 'module'
      ? '正在加载路由模块…'
      : '模块已就绪，正在加载页面数据…',
  );
</script>

<div class="route-loading" role="status" aria-live="polite" data-route-loading>
  <div class="loading-bar">
    <span class="spinner spinner-lg" aria-hidden="true"></span>
    <span>{phaseText}</span>
  </div>
  <div class="skeleton h-28"></div>
  <div class="skeleton h-16 w-80"></div>
  <div class="skeleton card-block"></div>
</div>
