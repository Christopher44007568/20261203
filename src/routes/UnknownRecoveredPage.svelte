<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';
  import { faultRegistry } from '../lib/demo/faults.svelte';
  import type { RouteParams } from '../lib/router/types';

  interface UnknownData {
    recoveredAt: number;
    callNo: number;
  }

  let { data, params: _params }: { data?: UnknownData; params?: RouteParams } = $props();
  const logs = $derived(faultRegistry.logs['unknown'] ?? []);
</script>

<div class="page-head">
  <span class="tag tag-success"><Icon name="check" size={13} /> 未知异常已恢复</span>
  <h1 style="margin-top:10px">数据加载在重试后成功</h1>
  <p>
    首次 loader 抛出的错误没有任何分类特征，被归类为 <code>unknown</code>；
    用户点击重试后 loader 第二次调用成功，路由正常渲染。
  </p>
</div>

<section class="card">
  <h2 style="font-size:17px">异常链路记录</h2>
  <ul class="call-log" data-call-log>
    {#each logs as log (log.at + '-' + log.callNo)}
      <li class={log.outcome === 'resolved' ? 'ok' : 'fail'}>
        <strong>第 {log.callNo} 次 loader 调用 · {log.outcome === 'resolved' ? '成功' : '失败'}</strong>
        <br />
        {log.message}
      </li>
    {/each}
  </ul>
  {#if data}
    <div class="inline-note" style="margin-bottom:0">
      <Icon name="check" size={18} />
      <span>恢复时间戳：{new Date(data.recoveredAt).toLocaleString('zh-CN')}（第 {data.callNo} 次调用）。</span>
    </div>
  {/if}
  <div class="page-actions">
    <RouteLink href="/lab/unknown" class="btn btn-primary btn-sm">
      <Icon name="retry" size={15} />
      <span>再演示一次</span>
    </RouteLink>
    <RouteLink href="/lab" class="btn btn-ghost btn-sm">
      <Icon name="back" size={15} />
      <span>演练索引</span>
    </RouteLink>
  </div>
</section>
