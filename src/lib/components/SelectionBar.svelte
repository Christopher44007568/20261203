<script lang="ts">
  import { engine, formatNumber, tree } from '../state';
  import { showToast } from '../toast';

  $: count = $engine.selectedCount;
  $: total = tree.n;
  $: percent = total === 0 ? 0 : (count / total) * 100;
  $: lastBatch = $engine.undoStack[$engine.undoStack.length - 1];

  function undo(): void {
    const batch = engine.undo();
    if (batch) showToast(`已撤销批次 #${batch.id}「${batch.label}」`);
  }

  function redo(): void {
    const batch = engine.redo();
    if (batch) showToast(`已重做批次 #${batch.id}「${batch.label}」`);
  }

  function clearAll(): void {
    const batch = engine.clearAll();
    if (batch) showToast(`已清空 ${formatNumber(batch.removed.length)} 个节点（可撤销恢复）`);
  }
</script>

<section class="card selection-bar" aria-label="选择概览">
  <div class="stat-block">
    <span class="stat-value" aria-live="polite">{formatNumber(count)}</span>
    <span class="stat-total">/ {formatNumber(total)} 已选节点</span>
  </div>

  <div class="progress-wrap">
    <div class="progress-track" role="progressbar" aria-valuenow={count} aria-valuemin={0} aria-valuemax={total}>
      <div class="progress-fill" style="width:{percent}%"></div>
    </div>
    <div class="progress-meta">
      <span>选择覆盖率 {percent.toFixed(2)}%</span>
      {#if lastBatch}
        <span class="last-batch">最近批次：#{lastBatch.id} {lastBatch.label}</span>
      {/if}
    </div>
  </div>

  <div class="bar-actions">
    <button type="button" class="btn" disabled={!$engine.canUndo} on:click={undo} title="撤销上一个批次（Ctrl+Z）">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M6 3L2.5 6.5 6 10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M3 6.5h7.5a3.5 3.5 0 010 7H8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
      <span>批量撤销</span>
    </button>
    <button type="button" class="btn" disabled={!$engine.canRedo} on:click={redo} title="重做（Ctrl+Shift+Z）">
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M10 3l3.5 3.5L10 10" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
        <path d="M13 6.5H5.5a3.5 3.5 0 000 7H8" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" />
      </svg>
      <span>重做</span>
    </button>
    <button type="button" class="btn btn-danger-ghost" disabled={count === 0} on:click={clearAll}>
      <svg width="15" height="15" viewBox="0 0 16 16" fill="none" aria-hidden="true">
        <path d="M3 4.5h10M6.5 4.5V3h3v1.5M5 4.5l.7 8h4.6l.7-8" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
      <span>清空</span>
    </button>
  </div>
</section>
