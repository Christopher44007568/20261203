<script lang="ts">
  import type { QueuedOperation } from '../network/types';

  interface Props {
    operations: QueuedOperation[];
    pendingDangerous: number;
    onConfirm: (id: string) => void;
    onRun: (id: string) => void;
    onCancel: (id: string) => void;
    onRemove: (id: string) => void;
    onClearFinished: () => void;
  }

  let {
    operations,
    pendingDangerous,
    onConfirm,
    onRun,
    onCancel,
    onRemove,
    onClearFinished
  }: Props = $props();

  const statusLabel: Record<QueuedOperation['status'], string> = {
    queued: '等待中',
    running: '执行中',
    succeeded: '已成功',
    failed: '已失败',
    canceled: '已取消'
  };
</script>

<section class="card queue">
  <header>
    <div>
      <h2>操作队列</h2>
      <p class="muted">
        共 {operations.length} 项 · 待确认危险操作 {pendingDangerous} 项
      </p>
    </div>
    <button type="button" onclick={onClearFinished}>清理已结束</button>
  </header>

  {#if operations.length === 0}
    <p class="muted empty">暂无暂存操作</p>
  {:else}
    <ul>
      {#each operations as op (op.id)}
        <li class="item" data-status={op.status}>
          <div class="meta">
            <div class="title-line">
              <span class="method">{op.method}</span>
              <strong>{op.label}</strong>
              {#if op.safety === 'dangerous'}
                <span class="badge danger-badge">危险</span>
              {:else}
                <span class="badge safe-badge">安全</span>
              {/if}
            </div>
            <p class="muted url">{op.url}</p>
            {#if op.lastError}
              <p class="error-text">最近错误：{op.lastError}</p>
            {/if}
            <p class="muted attempts">
              {statusLabel[op.status]} · 尝试 {op.attempts} 次
            </p>
          </div>

          <div class="actions">
            {#if op.status === 'queued'}
              {#if op.safety === 'dangerous' && !op.confirmedByUser}
                <button
                  type="button"
                  class="primary"
                  onclick={() => onConfirm(op.id)}
                >
                  确认执行
                </button>
              {:else}
                <button
                  type="button"
                  class="primary"
                  onclick={() => onRun(op.id)}
                >
                  立即执行
                </button>
              {/if}
              <button type="button" class="danger" onclick={() => onCancel(op.id)}>
                取消
              </button>
            {:else if op.status === 'failed'}
              <button type="button" onclick={() => onRemove(op.id)}>移除</button>
            {:else if op.status === 'canceled'}
              <button type="button" onclick={() => onRemove(op.id)}>移除</button>
            {/if}
          </div>
        </li>
      {/each}
    </ul>
  {/if}
</section>

<style>
  .queue header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin-bottom: 12px;
  }

  h2 {
    margin: 0;
    font-size: 17px;
  }

  .empty {
    margin: 8px 0;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 10px;
  }

  .item {
    display: flex;
    justify-content: space-between;
    gap: 12px;
    padding: 12px;
    border: 1px solid var(--border);
    border-radius: 10px;
    background: var(--panel-2);
  }

  .title-line {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .method {
    font-family: ui-monospace, monospace;
    font-size: 12px;
    background: var(--bg);
    padding: 2px 7px;
    border-radius: 6px;
  }

  .badge {
    font-size: 11px;
    padding: 2px 8px;
    border-radius: 999px;
  }

  .danger-badge {
    background: rgba(239, 68, 68, 0.18);
    color: #fca5a5;
  }

  .safe-badge {
    background: rgba(34, 197, 94, 0.16);
    color: #86efac;
  }

  .url {
    font-size: 12px;
    margin: 6px 0 0;
    word-break: break-all;
  }

  .attempts {
    font-size: 12px;
    margin: 4px 0 0;
  }

  .error-text {
    font-size: 12px;
    color: #fca5a5;
    margin: 6px 0 0;
  }

  .actions {
    display: flex;
    gap: 8px;
    align-items: flex-start;
    flex-shrink: 0;
  }
</style>
