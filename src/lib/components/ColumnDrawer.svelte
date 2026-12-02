<script lang="ts">
  import {
    ArrowDown,
    ArrowUp,
    Columns3,
    GripVertical,
    RotateCcw,
    Trash,
    TriangleExclamationPoint,
  } from '@lucide/svelte';
  import Drawer from './Drawer.svelte';
  import type { ColumnDef } from '../types';

  export let open = false;
  export let orderedColumns: ColumnDef[];
  export let deletedColumns: ColumnDef[];
  export let onMove: (columnId: string, direction: -1 | 1) => void;
  export let onDelete: (column: ColumnDef) => void;
  export let onRestore: (columnId: string) => void;
  export let onClose: () => void;

  const kindLabels: Record<ColumnDef['kind'], string> = {
    text: '文本',
    number: '数字',
    money: '金额',
    status: '状态',
    person: '成员',
    date: '日期',
  };
</script>

<Drawer
  {open}
  title="列与顺序"
  subtitle="拖动表格列标题，或在这里上下移动列。排序配置会随视图保存。"
  onClose={onClose}
>
  <div class="section-heading">
    <div>
      <span>可见列</span>
      <small>{orderedColumns.length} 列</small>
    </div>
    <span class="local-chip">自动保存</span>
  </div>

  <div class="column-list">
    {#each orderedColumns as column, index (column.id)}
      <div class="column-row">
        <span class="grip"><GripVertical size={13} /></span>
        <span class="order-number">{String(index + 1).padStart(2, '0')}</span>
        <span class="column-copy">
          <strong>{column.label}</strong>
          <small>{kindLabels[column.kind]} · {column.width}px</small>
        </span>
        <span class="move-actions">
          <button
            type="button"
            aria-label={`上移 ${column.label}`}
            disabled={index === 0}
            on:click={() => onMove(column.id, -1)}
          >
            <ArrowUp size={12} />
          </button>
          <button
            type="button"
            aria-label={`下移 ${column.label}`}
            disabled={index === orderedColumns.length - 1}
            on:click={() => onMove(column.id, 1)}
          >
            <ArrowDown size={12} />
          </button>
        </span>
        <button
          class="delete-column"
          type="button"
          aria-label={`删除 ${column.label} 列`}
          disabled={orderedColumns.length === 1}
          on:click={() => onDelete(column)}
        >
          <Trash size={13} />
        </button>
      </div>
    {/each}
  </div>

  <div class="notice-card">
    <span class="notice-icon"><TriangleExclamationPoint size={15} /></span>
    <div>
      <strong>删除列会影响已保存的视图</strong>
      <p>引用该列的视图会进入「待修复」状态，修复前不会覆盖配置。</p>
    </div>
  </div>

  <div class="section-heading deleted-heading">
    <div>
      <span>已删除列</span>
      <small>{deletedColumns.length} 个字段</small>
    </div>
    <Columns3 size={14} />
  </div>

  {#if deletedColumns.length}
    <div class="deleted-list">
      {#each deletedColumns as column}
        <div class="deleted-row">
          <span class="deleted-mark"><Trash size={11} /></span>
          <span class="column-copy">
            <strong>{column.label}</strong>
            <small>{column.id}</small>
          </span>
          <button type="button" on:click={() => onRestore(column.id)}>
            <RotateCcw size={12} />
            恢复列
          </button>
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty-deleted">没有已删除的列</div>
  {/if}
</Drawer>

<style>
  .section-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 10px;
    color: #47524c;
  }

  .section-heading > div {
    display: flex;
    align-items: baseline;
    gap: 7px;
  }

  .section-heading span {
    font-size: 10.5px;
    font-weight: 620;
  }

  .section-heading small {
    color: #98a09c;
    font-size: 8.5px;
  }

  .local-chip {
    padding: 3px 6px;
    color: #4d7c62 !important;
    font-size: 8px !important;
    font-weight: 550 !important;
    border: 1px solid #d8eadc;
    border-radius: 99px;
    background: #f1faf4;
  }

  .column-list {
    overflow: hidden;
    border: 1px solid #e5e6e0;
    border-radius: 10px;
    background: #fff;
  }

  .column-row {
    display: flex;
    align-items: center;
    gap: 7px;
    min-height: 47px;
    padding: 5px 8px;
    border-bottom: 1px solid #eeeee9;
  }

  .column-row:last-child {
    border-bottom: 0;
  }

  .column-row:hover {
    background: #fbfcf8;
  }

  .grip {
    display: grid;
    place-items: center;
    width: 17px;
    color: #c0c5c0;
    cursor: grab;
  }

  .order-number {
    display: grid;
    place-items: center;
    width: 21px;
    height: 21px;
    color: #849089;
    font-size: 7.5px;
    font-variant-numeric: tabular-nums;
    border: 1px solid #e7e8e3;
    border-radius: 5px;
    background: #f8f8f4;
  }

  .column-copy {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  .column-copy strong {
    overflow: hidden;
    color: #39443e;
    font-size: 10.5px;
    font-weight: 580;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .column-copy small {
    overflow: hidden;
    color: #969e9a;
    font-size: 8px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .move-actions {
    display: flex;
    gap: 2px;
  }

  .move-actions button,
  .delete-column {
    display: grid;
    place-items: center;
    width: 24px;
    height: 24px;
    padding: 0;
    color: #8d9791;
    border: 1px solid transparent;
    border-radius: 5px;
    background: transparent;
    cursor: pointer;
  }

  .move-actions button:hover:not(:disabled) {
    color: #334039;
    border-color: #e2e5de;
    background: #fff;
  }

  .move-actions button:disabled {
    color: #d4d7d2;
  }

  .delete-column:hover:not(:disabled) {
    color: #a74e4e;
    background: #fbefef;
  }

  .delete-column:disabled {
    color: #d4d7d2;
  }

  .notice-card {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    padding: 11px;
    margin-top: 13px;
    border: 1px solid #eddac5;
    border-radius: 9px;
    background: #fdf8f0;
  }

  .notice-icon {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 26px;
    height: 26px;
    color: #9a622f;
    border-radius: 7px;
    background: #f9eddc;
  }

  .notice-card strong {
    display: block;
    color: #6f512f;
    font-size: 9.5px;
    font-weight: 620;
  }

  .notice-card p {
    margin: 3px 0 0;
    color: #9c8063;
    font-size: 8.5px;
    line-height: 1.5;
  }

  .deleted-heading {
    margin-top: 26px;
    padding-top: 18px;
    border-top: 1px solid #ecece6;
  }

  .deleted-list {
    overflow: hidden;
    border: 1px solid #e8e8e2;
    border-radius: 9px;
    background: #fbfbf7;
  }

  .deleted-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 9px;
    border-bottom: 1px solid #eeeee9;
  }

  .deleted-row:last-child {
    border-bottom: 0;
  }

  .deleted-mark {
    display: grid;
    place-items: center;
    width: 23px;
    height: 23px;
    color: #9a8876;
    border-radius: 6px;
    background: #f2eee8;
  }

  .deleted-row button {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    height: 25px;
    padding: 0 7px;
    color: #4b6f5c;
    font-size: 8.5px;
    font-weight: 550;
    border: 1px solid #dce8df;
    border-radius: 6px;
    background: #fff;
    cursor: pointer;
  }

  .deleted-row button:hover {
    border-color: #bcd8c6;
    background: #f4fbf6;
  }

  .empty-deleted {
    padding: 16px;
    color: #9aa29e;
    font-size: 9px;
    text-align: center;
    border: 1px dashed #e2e4de;
    border-radius: 9px;
  }
</style>
