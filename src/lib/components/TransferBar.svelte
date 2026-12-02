<script lang="ts">
  import { store } from '../transfer/store.svelte';

  const busy = $derived(store.busy);
  const leftSelected = $derived(store.selectedCount('left'));
  const rightSelected = $derived(store.selectedCount('right'));

  async function moveToLeft(): Promise<void> {
    const ids = store.resolveMoveIds('right');
    if (ids.length > 0) await store.transfer(ids, 'right', 'button');
  }

  async function moveToRight(): Promise<void> {
    const ids = store.resolveMoveIds('left');
    if (ids.length > 0) await store.transfer(ids, 'left', 'button');
  }
</script>

<div class="transfer-bar" aria-label="批量转移操作">
  <button
    type="button"
    class="move-btn move-back"
    disabled={busy || rightSelected === 0}
    onclick={moveToLeft}
    title="将右侧选中的项目移回左侧候选池（与键盘 Enter / 拖放同一事务）"
  >
    <span class="move-arrow" aria-hidden="true">←</span>
    <span class="move-label">退回候选池</span>
    <span class="move-count">{rightSelected.toLocaleString()}</span>
  </button>

  <div class="bar-middle" aria-hidden="true">
    <span class="swap-glyph">⇄</span>
    <span class="bar-note">原子批次</span>
  </div>

  <button
    type="button"
    class="move-btn move-forward"
    disabled={busy || leftSelected === 0}
    onclick={moveToRight}
    title="将左侧选中的项目加入右侧已选（与键盘 Enter / 拖放同一事务）"
  >
    <span class="move-count">{leftSelected.toLocaleString()}</span>
    <span class="move-label">加入已选</span>
    <span class="move-arrow" aria-hidden="true">→</span>
  </button>
</div>

<style>
  .transfer-bar {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 12px;
    width: 132px;
    flex: none;
  }

  .move-btn {
    width: 100%;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 3px;
    padding: 12px 8px;
    border-radius: 14px;
    border: 1px solid var(--border);
    background: var(--surface);
    color: var(--text-secondary);
    cursor: pointer;
    font-size: 12.5px;
    font-weight: 700;
    transition: transform 0.12s ease, border-color 0.15s ease, box-shadow 0.15s ease,
      background 0.15s ease, color 0.15s ease;
    box-shadow: var(--shadow-panel);
  }

  .move-btn:hover:not(:disabled) {
    transform: translateY(-1px);
  }

  .move-btn:active:not(:disabled) {
    transform: translateY(0) scale(0.98);
  }

  .move-btn:disabled {
    opacity: 0.42;
    cursor: not-allowed;
    box-shadow: none;
  }

  .move-forward:hover:not(:disabled),
  .move-forward:not(:disabled) {
    border-color: var(--brand);
    background: linear-gradient(160deg, var(--brand), var(--brand-strong));
    color: #fff;
  }

  .move-back:hover:not(:disabled) {
    border-color: #0ea5a4;
    color: #0f766e;
    background: #f0fdfa;
  }

  .move-arrow {
    font-size: 22px;
    line-height: 1;
    font-weight: 800;
  }

  .move-count {
    min-width: 26px;
    padding: 1px 7px;
    border-radius: 999px;
    background: rgba(127, 127, 127, 0.14);
    font-size: 11.5px;
    font-weight: 800;
    font-variant-numeric: tabular-nums;
  }

  .move-forward .move-count {
    background: rgba(255, 255, 255, 0.22);
  }

  .bar-middle {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
    color: var(--text-muted);
  }

  .swap-glyph {
    font-size: 20px;
    color: var(--brand);
    opacity: 0.7;
  }

  .bar-note {
    font-size: 10.5px;
    letter-spacing: 0.12em;
  }

  @media (max-width: 900px) {
    .transfer-bar {
      flex-direction: row;
      width: 100%;
      order: 2;
    }

    .move-btn {
      flex-direction: row;
      justify-content: center;
      padding: 10px 12px;
    }

    .bar-middle {
      display: none;
    }
  }
</style>
