<script lang="ts">
  import { appState } from '../app-state.svelte';
  import { formatTime } from '../format';
  import type { PerfRun } from '../types';
  import StatusBadge from './StatusBadge.svelte';

  let { run }: { run: PerfRun } = $props();
</script>

<div class="panel">
  <div class="row" style="justify-content:space-between">
    <div>
      <div class="row" style="gap:12px">
        <h2 style="font-size:20px">{run.label}</h2>
        <StatusBadge status={run.status} />
        {#if run.id === appState.activeRunId}
          <span class="badge running">当前活动会话</span>
        {/if}
      </div>
      <p class="muted" style="margin:6px 0 0;font-size:12px">
        开始 {formatTime(run.startedAt)} · 结束 {formatTime(run.endedAt)} ·
        记录 ID <code>{run.id}</code>
      </p>
    </div>
    <div class="row">
      <button class="danger ghost" onclick={() => appState.removeRun(run.id)}>删除记录</button>
    </div>
  </div>
</div>
