<script lang="ts">
  import { formatTime } from '../format';
  import { METRIC_META, type PerfRun } from '../types';

  let { run }: { run: PerfRun } = $props();
</script>

{#if run.failures.length > 0}
  <div class="panel" style="border-color:var(--danger)">
    <div class="section-title">
      <h2 style="color:var(--danger)">采集失败（{run.failures.length}）</h2>
      <span class="muted" style="font-size:12px">API 抛错或观察器回调异常，与“缺少采集”严格区分</span>
    </div>
    <table>
      <thead>
        <tr>
          <th>时间</th>
          <th>来源</th>
          <th>页面</th>
          <th>错误信息</th>
        </tr>
      </thead>
      <tbody>
        {#each run.failures as failure (failure.id)}
          <tr>
            <td class="muted" style="white-space:nowrap">{formatTime(failure.at)}</td>
            <td>
              <span class="badge failed">{failure.source === 'collector' ? '采集器' : METRIC_META[failure.source].label}</span>
            </td>
            <td><code>{failure.page}</code></td>
            <td style="color:var(--danger)">{failure.message}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </div>
{/if}
