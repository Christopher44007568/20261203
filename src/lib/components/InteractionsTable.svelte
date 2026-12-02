<script lang="ts">
  import { formatDuration } from '../format';
  import type { PerfRun } from '../types';

  let { run }: { run: PerfRun } = $props();
  let pageFilter = $state<string>('all');

  const pages = $derived(['all', ...new Set(run.interactions.map((item) => item.page))]);
  const filtered = $derived(
    pageFilter === 'all'
      ? run.interactions
      : run.interactions.filter((item) => item.page === pageFilter)
  );
</script>

<div class="panel">
  <div class="section-title">
    <h2>交互明细（输入延迟 / INP 候选）</h2>
    <div class="row">
      <select bind:value={pageFilter} style="width:auto">
        {#each pages as page (page)}
          <option value={page}>{page === 'all' ? '全部页面' : page}</option>
        {/each}
      </select>
      <span class="muted" style="font-size:12px">{filtered.length} 条</span>
    </div>
  </div>
  {#if filtered.length === 0}
    <div class="empty-state">本会话未采集到交互事件（Event Timing）。可使用下方“演示注入”生成数据。</div>
  {:else}
    <table>
      <thead>
        <tr>
          <th>页面</th>
          <th>类型</th>
          <th>处理耗时</th>
          <th>到下一帧耗时</th>
          <th>interactionId</th>
        </tr>
      </thead>
      <tbody>
        {#each filtered as sample (sample.id)}
          <tr>
            <td><code>{sample.page}</code></td>
            <td>{sample.type}</td>
            <td class="metric-value">{formatDuration(sample.processingDuration)}</td>
            <td class="metric-value" style="color:{sample.duration > 200 ? 'var(--warn)' : 'inherit'}">
              {formatDuration(sample.duration)}
            </td>
            <td class="muted">{sample.interactionId}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>
