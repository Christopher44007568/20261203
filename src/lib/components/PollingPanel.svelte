<script lang="ts">
  import { formatClock } from '../format';
  import type { PollRow } from '../demo.svelte';
  import type { PollingCoordinator } from '../pauser/polling.svelte';

  let {
    coordinator,
    rows,
  }: {
    coordinator: PollingCoordinator<PollRow>;
    rows: readonly PollRow[];
  } = $props();

  const stats = $derived(coordinator.stats);
</script>

<div class="panel">
  <h2>轮询（暂停期间不发请求）</h2>
  <div class="stats">
    <div><strong>{stats.totalRuns}</strong><span>总次数</span></div>
    <div>
      <strong class:live={stats.inFlight}>{stats.inFlight ? '请求中' : '空闲'}</strong>
      <span>状态</span>
    </div>
    <div>
      <strong>{stats.lastRunAt ? formatClock(stats.lastRunAt) : '—'}</strong>
      <span>最近请求</span>
    </div>
  </div>
  {#if stats.lastError}
    <p class="error">最近错误：{stats.lastError}</p>
  {/if}
  <ul class="rows">
    {#each [...rows].reverse() as row (row.id)}
      <li>
        <span>#{row.id}</span>
        <span>{formatClock(row.at)}</span>
        <span class="ok">{row.status}</span>
      </li>
    {/each}
  </ul>
</div>

<style>
  .stats {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
    margin-bottom: 12px;
  }
  .stats div {
    background: var(--panel-2);
    border-radius: 10px;
    padding: 10px;
    text-align: center;
  }
  .stats strong {
    display: block;
    font-size: 16px;
  }
  .stats span {
    color: var(--muted);
    font-size: 12px;
  }
  .live {
    color: var(--green);
  }
  .error {
    color: var(--red);
    font-size: 13px;
  }
  .rows {
    list-style: none;
    margin: 0;
    padding: 0;
    max-height: 160px;
    overflow: auto;
    font-size: 13px;
  }
  .rows li {
    display: flex;
    justify-content: space-between;
    padding: 6px 2px;
    border-bottom: 1px solid var(--border);
  }
  .ok {
    color: var(--green);
  }
</style>
