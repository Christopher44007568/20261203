<script lang="ts">
  import { onMount } from 'svelte';
  import { appState } from './lib/app-state.svelte';
  import Sidebar from './lib/components/Sidebar.svelte';
  import RunHeader from './lib/components/RunHeader.svelte';
  import SummaryCards from './lib/components/SummaryCards.svelte';
  import PageMetricsTable from './lib/components/PageMetricsTable.svelte';
  import FailurePanel from './lib/components/FailurePanel.svelte';
  import InteractionsTable from './lib/components/InteractionsTable.svelte';
  import BudgetPanel from './lib/components/BudgetPanel.svelte';
  import BaselinePanel from './lib/components/BaselinePanel.svelte';
  import DemoPanel from './lib/components/DemoPanel.svelte';

  onMount(() => {
    appState.tryResume();
  });

  const run = $derived(appState.selectedRun);
  const baseline = $derived(appState.selectedBaseline);
</script>

<div class="app-shell">
  <Sidebar />
  <main class="main">
    {#if run}
      <RunHeader {run} />
      <div style="margin-top:16px">
        <SummaryCards {run} />
      </div>
      <div style="margin-top:16px">
        <PageMetricsTable {run} {baseline} />
      </div>
      <div style="margin-top:16px">
        <FailurePanel {run} />
      </div>
      <div style="margin-top:16px">
        <InteractionsTable {run} />
      </div>
      <div style="margin-top:16px">
        <BaselinePanel />
      </div>
      <div style="margin-top:16px">
        <DemoPanel />
      </div>
    {:else}
      <div class="panel empty-state" style="margin-top:80px">
        <h2 style="margin-bottom:8px">还没有测试记录</h2>
        <p>点击左侧“开始采集”，浏览器会通过 PerformanceObserver 采集导航耗时、长任务、布局偏移和输入延迟；所有数据仅保存在本地浏览器。</p>
      </div>
    {/if}
    <div style="margin-top:16px">
      <BudgetPanel />
    </div>
  </main>
</div>

{#if appState.lastError}
  <div class="toast" role="alert">
    <div class="row" style="justify-content:space-between">
      <strong style="color:var(--danger)">错误</strong>
      <button class="ghost" onclick={() => appState.dismissError()}>关闭</button>
    </div>
    <p style="margin:8px 0 0">{appState.lastError}</p>
  </div>
{/if}
