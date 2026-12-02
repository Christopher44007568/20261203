<script lang="ts">
  import { onMount } from 'svelte';
  import type { AnimationCoordinator } from '../pauser/animation.svelte';

  let { coordinator }: { coordinator: AnimationCoordinator } = $props();
  let box: HTMLDivElement;

  onMount(() => {
    const animation = box.animate(
      [
        { transform: 'translateX(0) rotate(0deg)', backgroundColor: '#5b8cff' },
        { transform: 'translateX(180px) rotate(180deg)', backgroundColor: '#a78bfa' },
        { transform: 'translateX(0) rotate(360deg)', backgroundColor: '#5b8cff' },
      ],
      { duration: 3000, iterations: Infinity, easing: 'ease-in-out' },
    );
    coordinator.register(animation);
  });
</script>

<div class="panel">
  <h2>动画（WAAPI 随暂停冻结/恢复）</h2>
  <div class="track">
    <div class="box" bind:this={box}></div>
  </div>
  <p class="hint">暂停时动画停在当前帧，恢复后从同一帧继续，无跳变。</p>
</div>

<style>
  .track {
    position: relative;
    height: 80px;
    border-radius: 12px;
    background: var(--panel-2);
    display: flex;
    align-items: center;
    padding: 0 12px;
  }
  .box {
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: var(--accent);
  }
  .hint {
    color: var(--muted);
    font-size: 13px;
    margin: 10px 0 0;
  }
</style>
