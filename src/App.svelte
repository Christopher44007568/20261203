<script lang="ts">
  import { onDestroy, onMount } from 'svelte';
  import AnimationPanel from './lib/components/AnimationPanel.svelte';
  import PauseLog from './lib/components/PauseLog.svelte';
  import PollingPanel from './lib/components/PollingPanel.svelte';
  import ReasonBadge from './lib/components/ReasonBadge.svelte';
  import TimerPanel from './lib/components/TimerPanel.svelte';
  import { DemoSession } from './lib/demo.svelte';

  const session = new DemoSession();
  let started = $state(false);

  onMount(() => {
    session.start();
    started = true;
  });
  onDestroy(() => session.destroy());

  const snapshot = $derived(session.pauser.snapshot);
  const isManual = $derived(snapshot?.activeReasons.includes('manual') ?? false);

  function toggleManual(): void {
    if (isManual) {
      session.pauser.resumeManual();
    } else {
      session.pauser.pauseManual();
    }
  }

  function simulateSleep(): void {
    // mono 仅走 1 个心跳，墙钟前进 35s，触发 sleep 检测
    session.pauser.simulateSleep(1_000, 35_000);
  }
</script>

<main>
  <header>
    <div>
      <h1>进度暂停器</h1>
      <p>协调计时 · 轮询 · 动画，区分手动暂停、页面隐藏与系统休眠</p>
    </div>
    <span class="badge {snapshot?.paused ? 'paused' : 'running'}">
      <span class="dot"></span>
      {snapshot?.paused ? '已暂停' : '运行中'}
    </span>
  </header>

  <section class="controls panel">
    <button
      class="primary"
      onclick={toggleManual}
      disabled={!started}
    >
      {isManual ? '手动恢复' : '手动暂停'}
    </button>
    <button onclick={simulateSleep} disabled={!started || snapshot?.paused === true}>
      模拟系统休眠 35s
    </button>
    <div class="active">
      激活原因：
      {#if snapshot && snapshot.activeReasons.length > 0}
        {#each snapshot.activeReasons as reason (reason)}
          <ReasonBadge {reason} />
        {/each}
      {:else}
        <span class="none">无</span>
      {/if}
    </div>
  </section>

  <section class="grid">
    <TimerPanel store={session.pauser} />
    <PollingPanel coordinator={session.polling} rows={session.pollRows} />
  </section>

  <section class="grid">
    <AnimationPanel coordinator={session.animation} />
    <PauseLog segments={snapshot?.segments ?? []} />
  </section>

  <footer>
    切换浏览器标签页或最小化窗口可触发「页面隐藏」；恢复时计时与请求自动续接。
  </footer>
</main>

<style>
  main {
    max-width: 1080px;
    margin: 0 auto;
    padding: 32px 20px 48px;
    display: grid;
    gap: 18px;
  }
  header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
  }
  h1 {
    margin: 0 0 6px;
    font-size: 26px;
  }
  header p {
    margin: 0;
    color: var(--muted);
    font-size: 14px;
  }
  .controls {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
  }
  .active {
    margin-left: auto;
    display: flex;
    align-items: center;
    gap: 8px;
    color: var(--muted);
    font-size: 13px;
  }
  .none {
    color: var(--green);
  }
  footer {
    color: var(--muted);
    font-size: 13px;
    text-align: center;
    margin-top: 8px;
  }
</style>
