<script lang="ts">
  import { engine, formatNumber, formatTime } from '../state';
  import { showToast } from '../toast';

  export let onLocate: (id: string) => void = () => {};

  function undoThroughBatch(batchId: number, label: string): void {
    const reverted = engine.undoThrough(batchId);
    showToast(`已撤销「${label}」及其后 ${reverted.length - 1} 个批次，共 ${reverted.length} 批`);
  }

  function redoLatest(): void {
    const batch = engine.redo();
    if (batch) showToast(`已重做批次 #${batch.id}「${batch.label}」`);
  }

  function locateTarget(targetId: string | null): void {
    if (targetId) onLocate(targetId);
  }
</script>

<div class="side-body">
  <div class="panel-toolbar">
    <span class="panel-title">操作批次 · {$engine.undoStack.length} 个已应用</span>
    <button type="button" class="btn btn-sm" disabled={!$engine.canRedo} on:click={redoLatest}>
      重做最新
    </button>
  </div>

  {#if $engine.redoStack.length > 0}
    <div class="redo-hint">
      <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M13 8a5 5 0 11-1.46-3.54M13 2.5V5h-2.5" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      有 {$engine.redoStack.length} 个已撤销批次，可通过「重做」恢复；发起新操作会清空重做分支。
    </div>
  {/if}

  <div class="panel-scroll">
    {#if $engine.undoStack.length === 0}
      <div class="empty-state">
        <div class="empty-icon">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" aria-hidden="true">
            <path d="M4 7h16M4 12h16M4 17h10" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          </svg>
        </div>
        <h4>还没有操作批次</h4>
        <p>勾选节点、全选子树或使用「全选筛选结果」后，<br />每个手势都会成为一个可整批撤销的记录。</p>
      </div>
    {:else}
      <ul class="hist-list">
        {#each [...$engine.undoStack].reverse() as batch (batch.id)}
          <li
            class="hist-item"
            class:is-latest={batch.id === $engine.undoStack[$engine.undoStack.length - 1]?.id}
          >
            <div class="hist-top">
              <span class="hist-id">#{batch.id}</span>
              <span class="hist-label" title={batch.label}>{batch.label}</span>
            </div>
            <div class="hist-meta">
              <span>{formatTime(batch.at)}</span>
              <span class="delta-add">+{formatNumber(batch.added.length)}</span>
              <span class="delta-remove">−{formatNumber(batch.removed.length)}</span>
              {#if batch.targetId}<span>· 针对目录节点</span>{/if}
            </div>
            <div class="hist-actions">
              {#if batch.targetId}
                <button type="button" class="btn btn-sm" on:click={() => locateTarget(batch.targetId)}>
                  定位节点
                </button>
              {/if}
              <button
                type="button"
                class="btn btn-sm"
                on:click={() => undoThroughBatch(batch.id, batch.label)}
              >
                撤销此步及之后
              </button>
            </div>
          </li>
        {/each}
      </ul>
    {/if}
  </div>
</div>
