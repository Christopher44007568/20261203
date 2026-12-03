<script lang="ts">
  import type { ConnectivitySnapshot } from '../network/types';

  interface Props {
    snapshot: ConnectivitySnapshot;
  }

  let { snapshot }: Props = $props();

  const copy: Record<
    ConnectivitySnapshot['status'],
    { label: string; detail: string }
  > = {
    online: {
      label: '在线',
      detail: '服务响应正常'
    },
    slow: {
      label: '慢网络',
      detail: '连接可用但延迟较高，请求可能需要更久'
    },
    reconnecting: {
      label: '重连中',
      detail: '浏览器在线但服务暂不可达，正在自动探测'
    },
    offline: {
      label: '已离线',
      detail: '全局断网：操作会被暂存，危险操作恢复后需手动确认'
    }
  };
</script>

<!--
  始终只有一个横幅节点：class 随状态切换，
  连续 online/offline 事件只更新文本，不会产生叠加横幅。
-->
<section
  class="banner"
  data-status={snapshot.status}
  role="status"
  aria-live="polite"
>
  <span class="dot" aria-hidden="true"></span>
  <div class="text">
    <strong>{copy[snapshot.status].label}</strong>
    <span>{copy[snapshot.status].detail}</span>
  </div>
  <dl class="metrics">
    <div>
      <dt>浏览器</dt>
      <dd>{snapshot.browserOnline ? 'onLine' : 'offLine'}</dd>
    </div>
    <div>
      <dt>探测延迟</dt>
      <dd>
        {snapshot.lastLatencyMs === null
          ? '—'
          : `${Math.round(snapshot.lastLatencyMs)} ms`}
      </dd>
    </div>
    <div>
      <dt>失败计数</dt>
      <dd>{snapshot.failedProbes}</dd>
    </div>
  </dl>
</section>

<style>
  .banner {
    display: flex;
    align-items: center;
    gap: 14px;
    padding: 14px 18px;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--panel);
    border-left-width: 5px;
  }

  .banner[data-status='online'] {
    border-left-color: var(--online);
  }
  .banner[data-status='slow'] {
    border-left-color: var(--slow);
  }
  .banner[data-status='reconnecting'] {
    border-left-color: var(--reconnecting);
  }
  .banner[data-status='offline'] {
    border-left-color: var(--offline);
  }

  .dot {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    flex-shrink: 0;
    background: var(--muted);
  }

  .banner[data-status='online'] .dot {
    background: var(--online);
  }
  .banner[data-status='slow'] .dot {
    background: var(--slow);
  }
  .banner[data-status='reconnecting'] .dot {
    background: var(--reconnecting);
    animation: pulse 1.2s infinite;
  }
  .banner[data-status='offline'] .dot {
    background: var(--offline);
  }

  .text {
    display: flex;
    flex-direction: column;
    gap: 2px;
    min-width: 0;
  }

  .text span {
    color: var(--muted);
    font-size: 13px;
  }

  .metrics {
    display: flex;
    gap: 18px;
    margin: 0 0 0 auto;
  }

  .metrics div {
    display: flex;
    flex-direction: column;
    align-items: flex-end;
    gap: 2px;
  }

  .metrics dt {
    font-size: 11px;
    color: var(--muted);
  }

  .metrics dd {
    margin: 0;
    font-size: 13px;
    font-weight: 600;
  }

  @keyframes pulse {
    0%,
    100% {
      opacity: 1;
    }
    50% {
      opacity: 0.35;
    }
  }

  @media (max-width: 720px) {
    .metrics {
      display: none;
    }
  }
</style>
