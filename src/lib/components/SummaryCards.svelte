<script lang="ts">
  import { summarizeStatuses } from '../budget';
  import type { PerfRun } from '../types';

  let { run }: { run: PerfRun } = $props();
  const summary = $derived(summarizeStatuses(run.pages));

  const cards = [
    { key: 'ok', label: '达标', color: 'var(--ok)' },
    { key: 'exceeded', label: '预算超标', color: 'var(--warn)' },
    { key: 'missing', label: '缺少采集', color: 'var(--missing)' },
    { key: 'failed', label: '采集失败', color: 'var(--danger)' }
  ] as const;
</script>

<div class="stat-grid">
  {#each cards as card (card.key)}
    <div class="stat-card">
      <span class="muted" style="font-size:12px">{card.label}</span>
      <div class="num" style="color:{card.color}">{summary[card.key]}</div>
    </div>
  {/each}
</div>
