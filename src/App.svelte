<script lang="ts">
  import { onDestroy } from 'svelte';
  import ConnectivityBanner from './lib/components/ConnectivityBanner.svelte';
  import ToastHost from './lib/components/ToastHost.svelte';
  import QueuePanel from './lib/components/QueuePanel.svelte';
  import { createApp } from './lib/app';
  import { createMockServer, type MockServiceMode } from './lib/mock/server';
  import { createSimulator } from './lib/mock/simulator';
  import { RequestError } from './lib/network/types';

  const server = createMockServer();
  const simulator = createSimulator(server);

  const app = createApp({
    fetchImpl: server.fetch,
    connectivity: {
      env: simulator.env,
      probe: simulator.probe,
      probeIntervalMs: 4000,
      probeTimeoutMs: 6000,
      machine: { slowLatencyMs: 3000, failureThreshold: 2 }
    }
  });

  let mode: MockServiceMode = 'normal';
  let messageText = '';
  let actionError = '';
  let requestLog: string[] = [];

  const connectivitySnapshot = app.connectivity.snapshot;
  const queueOperations = app.queue.operations;
  const pendingDangerous = app.queue.pendingDangerousCount;
  const notificationList = app.notifications.notifications;

  const modes: Array<{ value: MockServiceMode; label: string; hint: string }> = [
    { value: 'normal', label: '正常网络', hint: '低延迟、全部成功' },
    { value: 'slow', label: '慢网络', hint: '请求延迟 3.5–5 秒' },
    { value: 'down', label: '服务故障', hint: '浏览器在线但请求失败' },
    { value: 'offline', label: '全局断网', hint: 'navigator.onLine = false' }
  ];

  function switchMode(next: MockServiceMode) {
    mode = next;
    simulator.setMode(next);
  }

  function log(line: string) {
    requestLog = [`${new Date().toLocaleTimeString()} · ${line}`, ...requestLog].slice(0, 8);
  }

  async function sendMessage() {
    const text = messageText.trim();
    if (!text) return;
    actionError = '';
    const key = `POST /api/messages ${text}`;
    try {
      const result = await app.submit({
        key,
        label: `发送消息：${text}`,
        method: 'POST',
        url: '/api/messages',
        run: () =>
          app.http.request<{ message: { id: number } }>('/api/messages', {
            method: 'POST',
            body: JSON.stringify({ text }),
            headers: { 'Content-Type': 'application/json' }
          })
      });
      if (result.outcome === 'sent') {
        log(`消息发送成功（id=${result.result.data.message.id}）`);
        messageText = '';
      } else {
        log(`危险操作已暂存（去重=${result.deduped ? '是' : '否'}），恢复后需确认`);
        messageText = '';
      }
    } catch (error) {
      actionError = describeError(error);
      log(actionError);
    }
  }

  async function sendSafeGet() {
    actionError = '';
    try {
      const result = await app.submit({
        key: 'GET /api/messages',
        label: '刷新消息列表',
        method: 'GET',
        url: '/api/messages',
        run: () => app.http.request('/api/messages')
      });
      log(
        result.outcome === 'sent'
          ? `列表刷新成功，耗时 ${result.result.latencyMs} ms${result.result.slow ? '（慢）' : ''}`
          : '安全请求已暂存，恢复后自动执行'
      );
    } catch (error) {
      actionError = describeError(error);
      log(actionError);
    }
  }

  async function triggerHttpError() {
    actionError = '';
    try {
      await app.http.request('/api/messages', {
        method: 'POST',
        body: JSON.stringify({ text: '' }),
        headers: { 'Content-Type': 'application/json' }
      });
    } catch (error) {
      actionError = describeError(error);
      log(`单次请求失败：${actionError}`);
    }
  }

  function describeError(error: unknown): string {
    if (error instanceof RequestError) {
      if (error.kind === 'http') {
        return `单次请求失败（HTTP ${error.status ?? '?'}），不影响全局状态`;
      }
      if (error.kind === 'aborted') return '请求被主动取消';
      return error.isGlobalOutage
        ? '全局网络故障，操作已转入队列暂存'
        : `网络错误：${error.message}`;
    }
    return error instanceof Error ? error.message : String(error);
  }

  onDestroy(() => app.destroy());
</script>

<main class="layout">
  <header class="page-header">
    <h1>网络状态统一管理</h1>
    <p class="muted">
      Svelte 5 + TypeScript · 在线 / 慢网络 / 重连 / 离线四态统一建模
    </p>
  </header>

  <ConnectivityBanner snapshot={$connectivitySnapshot} />

  <section class="card">
    <h2>网络模拟</h2>
    <div class="mode-grid">
      {#each modes as item (item.value)}
        <button
          type="button"
          class="mode"
          class:selected={mode === item.value}
          onclick={() => switchMode(item.value)}
        >
          <strong>{item.label}</strong>
          <span class="muted">{item.hint}</span>
        </button>
      {/each}
    </div>
    <p class="muted tip">
      提示：反复点击同一模式不会产生重复通知；状态未变化时横幅与 toast 均不更新。
    </p>
  </section>

  <section class="card">
    <h2>请求操作</h2>
    <div class="form-row">
      <input
        bind:value={messageText}
        placeholder="输入消息内容（POST 属于危险操作）"
        onkeydown={(event) => event.key === 'Enter' && sendMessage()}
      />
      <button type="button" class="primary" onclick={sendMessage}>
        发送消息
      </button>
    </div>
    <div class="action-row">
      <button type="button" onclick={sendSafeGet}>刷新列表（安全 GET）</button>
      <button type="button" onclick={triggerHttpError}>
        触发单次 400（请求级失败）
      </button>
      <button
        type="button"
        onclick={() => void app.connectivity.runProbe()}
      >
        立即探测一次
      </button>
    </div>
    {#if actionError}
      <p class="error-text" role="alert">{actionError}</p>
    {/if}
  </section>

  <QueuePanel
    operations={$queueOperations}
    pendingDangerous={$pendingDangerous}
    onConfirm={(id) => app.queue.confirm(id)}
    onRun={(id) => void app.queue.runOnce(id)}
    onCancel={(id) => app.queue.cancel(id)}
    onRemove={(id) => app.queue.remove(id)}
    onClearFinished={() => app.queue.clearFinished()}
  />

  <section class="card">
    <h2>请求日志</h2>
    {#if requestLog.length === 0}
      <p class="muted">暂无记录</p>
    {:else}
      <ul class="logs">
        {#each requestLog as line (line)}
          <li>{line}</li>
        {/each}
      </ul>
    {/if}
  </section>
</main>

<ToastHost
  notifications={$notificationList}
  onDismiss={(id) => app.notifications.dismiss(id)}
/>

<style>
  .layout {
    max-width: 920px;
    margin: 0 auto;
    padding: 28px 18px 60px;
    display: flex;
    flex-direction: column;
    gap: 18px;
  }

  .page-header h1 {
    margin: 0 0 6px;
    font-size: 24px;
  }

  .page-header p {
    margin: 0;
  }

  h2 {
    margin: 0 0 12px;
    font-size: 17px;
  }

  .mode-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
    gap: 10px;
  }

  .mode {
    display: flex;
    flex-direction: column;
    gap: 4px;
    align-items: flex-start;
    text-align: left;
  }

  .mode.selected {
    border-color: #38bdf8;
    box-shadow: 0 0 0 1px #38bdf8 inset;
  }

  .tip {
    margin: 12px 0 0;
    font-size: 13px;
  }

  .form-row {
    display: flex;
    gap: 10px;
  }

  .action-row {
    display: flex;
    flex-wrap: wrap;
    gap: 10px;
    margin-top: 12px;
  }

  .error-text {
    color: #fca5a5;
    font-size: 13px;
    margin: 12px 0 0;
  }

  .logs {
    margin: 0;
    padding-left: 18px;
    display: flex;
    flex-direction: column;
    gap: 6px;
    font-size: 13px;
    color: var(--muted);
  }
</style>
