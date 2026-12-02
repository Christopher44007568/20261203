<script lang="ts">
  import { appState } from '../app-state.svelte';
  import { formatTime } from '../format';
  import StatusBadge from './StatusBadge.svelte';

  let label = $state(`测试 ${new Date().toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`);

  function start() {
    const name = label.trim() || '未命名测试';
    appState.startRecording(name);
    label = `测试 ${new Date().toLocaleString('zh-CN', { hour12: false, month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
  }
</script>

<aside class="sidebar">
  <div>
    <h1 style="font-size:18px">性能预算分析器</h1>
    <p class="muted" style="margin:6px 0 0;font-size:12px">导航耗时 · 长任务 · 布局偏移 · 输入延迟</p>
  </div>

  <div class="panel" style="padding:14px">
    <h3 style="font-size:13px;margin-bottom:8px">采集控制</h3>
    <input bind:value={label} placeholder="测试记录名称" disabled={appState.isRecording} />
    <div class="row" style="margin-top:10px">
      {#if appState.isRecording}
        <button class="danger grow" onclick={() => appState.stopRecording()}>■ 停止采集</button>
      {:else}
        <button class="primary grow" onclick={start}>● 开始采集</button>
      {/if}
    </div>
    {#if appState.activeRunId}
      <p class="muted" style="font-size:12px;margin:8px 0 0">
        活动会话 <code>{appState.activeRunId.slice(0, 14)}…</code>
      </p>
    {/if}
  </div>

  <div style="flex:1;min-height:0">
    <h3 style="font-size:13px;margin-bottom:8px">测试记录（{appState.runs.length}）</h3>
    <div style="display:flex;flex-direction:column;gap:8px">
      {#each appState.runs as run (run.id)}
        <button
          class="run-item {appState.selectedRunId === run.id ? 'active' : ''}"
          onclick={() => appState.selectRun(run.id)}
        >
          <div class="row" style="justify-content:space-between;width:100%">
            <strong style="font-size:13px">{run.label}</strong>
            <StatusBadge status={run.status} />
          </div>
          <span class="muted" style="font-size:11px">{formatTime(run.startedAt)} · {run.pages.length} 页面</span>
        </button>
      {:else}
        <p class="muted" style="font-size:12px">暂无记录，点击“开始采集”</p>
      {/each}
    </div>
  </div>

  <p class="muted" style="font-size:11px;margin:0">
    数据仅保存在本浏览器 localStorage / sessionStorage，不上传任何服务器。
  </p>
</aside>
