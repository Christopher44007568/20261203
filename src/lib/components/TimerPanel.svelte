<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import { formatDuration, formatPaused } from '../format';
  import type { PauserStore } from '../pauser/pauser.svelte';
  import { PauserTicker } from '../pauser/ticker.svelte';
  import ReasonBadge from './ReasonBadge.svelte';

  let { store }: { store: PauserStore } = $props();
  let display = $state(0);
  // controller 是稳定引用，这里有意只捕获一次
  // svelte-ignore state_referenced_locally
  const controller = store.controller;

  const ticker = new PauserTicker(controller, () => {
    display = controller.getSnapshot().elapsedMs;
  });

  onMount(() => ticker.start());
  onDestroy(() => ticker.stop());

  const snapshot = $derived(store.snapshot);
  const progress = $derived(display % 10_000 / 10_000);
</script>

<div class="panel timer">
  <h2>计时（已扣除全部暂停时长）</h2>
  <div class="readout" class:frozen={snapshot?.paused}>{formatDuration(display)}</div>
  <div class="bar">
    <div class="fill" style={`width:${progress * 100}%`}></div>
  </div>
  <div class="meta">
    <span>累计暂停：{formatPaused(snapshot?.pausedMs ?? 0)}</span>
    <div class="reasons">
      {#each snapshot?.activeReasons ?? [] as reason (reason)}
        <ReasonBadge {reason} />
      {/each}
    </div>
  </div>
</div>

<style>
  .readout {
    font-variant-numeric: tabular-nums;
    font-size: 44px;
    font-weight: 700;
    letter-spacing: 0.04em;
    margin: 8px 0 14px;
  }
  .readout.frozen {
    color: var(--amber);
  }
  .bar {
    height: 10px;
    border-radius: 999px;
    background: var(--panel-2);
    overflow: hidden;
  }
  .fill {
    height: 100%;
    background: linear-gradient(90deg, var(--accent), var(--purple));
    transition: width 0.12s linear;
  }
  .meta {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-top: 12px;
    color: var(--muted);
    font-size: 13px;
    gap: 8px;
    flex-wrap: wrap;
  }
  .reasons {
    display: flex;
    gap: 6px;
  }
</style>
