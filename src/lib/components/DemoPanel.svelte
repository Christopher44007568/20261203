<script lang="ts">
  import { appState } from '../app-state.svelte';

  const recording = $derived(appState.isRecording);
</script>

<div class="panel">
  <div class="section-title">
    <h2>演示注入</h2>
    <span class="muted" style="font-size:12px">仅写入当前活动会话缓冲</span>
  </div>
  {#if !recording}
    <div class="empty-state" style="padding:20px">请先在左侧“开始采集”，再注入演示数据。</div>
  {:else}
    <div class="row wrap">
      <button onclick={() => appState.demoPushLongTask(260)}>注入长任务 260ms（超标）</button>
      <button onclick={() => appState.demoPushLongTask(90)}>注入长任务 90ms（达标）</button>
      <button onclick={() => appState.demoPushLayoutShift(0.25)}>注入布局偏移 0.25（超标）</button>
      <button onclick={() => appState.demoPushInteraction(320)}>注入交互 320ms（超标）</button>
      <button onclick={() => appState.demoPushInteraction(80)}>注入交互 80ms（达标）</button>
      <button class="danger" onclick={() => appState.demoInjectFailure('longTask')}>模拟长任务采集失败</button>
      <button class="danger" onclick={() => appState.demoInjectFailure('inp')}>模拟输入延迟采集失败</button>
    </div>
    <p class="muted" style="font-size:12px;margin-bottom:0">
      未注入数据且浏览器无对应条目时，指标显示“缺少采集”；注入失败后对应指标显示“采集失败”，两类问题分区呈现。
    </p>
  {/if}
</div>
