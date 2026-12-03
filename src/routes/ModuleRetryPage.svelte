<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';
  import { faultRegistry } from '../lib/demo/faults.svelte';
  import type { RouteParams } from '../lib/router/types';

  let { params: _params }: { params?: RouteParams } = $props();

  const logs = $derived(faultRegistry.logs['module-retry'] ?? []);
</script>

<div class="page-head">
  <span class="tag tag-success"><Icon name="check" size={13} /> 模块恢复成功</span>
  <h1 style="margin-top:10px">失败模块已重新加载</h1>
  <p>
    本页面就是被重试的那个懒加载模块。前两次加载被故障注入拒绝，第三次重试调用动态 import
    成功后挂载；整个过程中页头、导航与页脚从未卸载。
  </p>
</div>

<div class="panel-grid">
  <section class="card">
    <h2 style="font-size:17px">模块加载器调用记录</h2>
    {#if logs.length === 0}
      <p style="color:var(--muted);font-size:14px">暂无记录。</p>
    {:else}
      <ul class="call-log" data-call-log>
        {#each logs as log (log.at + '-' + log.callNo)}
          <li class={log.outcome === 'resolved' ? 'ok' : 'fail'}>
            <strong>第 {log.callNo} 次调用 · {log.outcome === 'resolved' ? '成功' : '失败'}</strong>
            <br />
            {log.message}
          </li>
        {/each}
      </ul>
    {/if}
  </section>

  <aside class="card">
    <h2 style="font-size:16px">接下来</h2>
    <p style="font-size:14px;color:var(--muted)">
      可以再次进入该场景体验完整流程，或前往持续失败场景观察重试封顶。
    </p>
    <div class="page-actions" style="margin-top:14px">
      <RouteLink href="/lab/module-retry" class="btn btn-primary btn-sm">
        <Icon name="retry" size={15} />
        <span>重新体验</span>
      </RouteLink>
      <RouteLink href="/lab/module-stuck" class="btn btn-sm">
        <Icon name="alert" size={15} />
        <span>持续失败场景</span>
      </RouteLink>
      <RouteLink href="/lab" class="btn btn-ghost btn-sm">
        <Icon name="back" size={15} />
        <span>演练索引</span>
      </RouteLink>
    </div>
  </aside>
</div>
