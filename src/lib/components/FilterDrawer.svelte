<script lang="ts">
  import { Funnel, Plus, Trash } from '@lucide/svelte';
  import Drawer from './Drawer.svelte';
  import type { ColumnDef, FilterOperator, FilterRule } from '../types';
  import { createId, operatorLabel } from '../utils';

  export let open = false;
  export let columns: ColumnDef[];
  export let deletedColumns: ColumnDef[] = [];
  export let filters: FilterRule[];
  export let onAdd: (filter: FilterRule) => void;
  export let onRemove: (filterId: string) => void;
  export let onClose: () => void;

  const stringOperators: FilterOperator[] = ['contains', 'not_contains', 'equals', 'not_equals'];
  const orderedOperators: FilterOperator[] = [
    'equals',
    'not_equals',
    'gt',
    'gte',
    'lt',
    'lte',
    'contains',
    'not_contains',
  ];

  let columnId = columns[0]?.id ?? '';
  let operator: FilterOperator = 'contains';
  let value = '';

  $: selectedColumn = columns.find((column) => column.id === columnId);
  $: availableOperators =
    selectedColumn && ['number', 'money', 'date'].includes(selectedColumn.kind)
      ? orderedOperators
      : stringOperators;
  $: allColumns = [...columns, ...deletedColumns];

  function columnFor(id: string): ColumnDef | undefined {
    return allColumns.find((column) => column.id === id);
  }

  function handleColumnChange() {
    if (!availableOperators.includes(operator)) {
      operator = availableOperators[0];
    }
    value = '';
  }

  function submitFilter() {
    if (!columnId || !value.trim()) return;
    onAdd({
      id: createId('filter'),
      columnId,
      operator,
      value: value.trim(),
    });
    value = '';
  }
</script>

<Drawer
  {open}
  title="筛选条件"
  subtitle="条件会随当前视图保存，并在切换视图时恢复。"
  onClose={onClose}
>
  <div class="filter-builder">
    <div class="builder-heading">
      <span class="builder-icon"><Funnel size={14} /></span>
      <div>
        <strong>添加筛选规则</strong>
        <p>多个条件之间使用「并且」逻辑。</p>
      </div>
    </div>

    <label class="field-label" for="filter-column">字段</label>
    <select id="filter-column" bind:value={columnId} on:change={handleColumnChange}>
      {#each columns as column}
        <option value={column.id}>{column.label}</option>
      {/each}
    </select>

    <div class="field-row">
      <label>
        <span class="field-label">关系</span>
        <select bind:value={operator}>
          {#each availableOperators as option}
            <option value={option}>{operatorLabel(option)}</option>
          {/each}
        </select>
      </label>
      <label class="value-field">
        <span class="field-label">值</span>
        <input
          type={selectedColumn?.kind === 'number' || selectedColumn?.kind === 'money'
            ? 'number'
            : selectedColumn?.kind === 'date'
              ? 'date'
              : 'text'}
          bind:value
          placeholder="输入筛选值"
          on:keydown={(event) => event.key === 'Enter' && submitFilter()}
        />
      </label>
    </div>

    <button class="add-filter-button" type="button" disabled={!value.trim()} on:click={submitFilter}>
      <Plus size={14} />
      添加条件
    </button>
  </div>

  <div class="section-heading">
    <span>已应用条件</span>
    <span class="count-pill">{filters.length}</span>
  </div>

  {#if filters.length}
    <div class="filter-list">
      {#each filters as filter}
        {@const column = columnFor(filter.columnId)}
        <div class="filter-row" class:missing={!columns.some((item) => item.id === filter.columnId)}>
          <span class="filter-grip"></span>
          <div class="filter-copy">
            <strong>{column?.label ?? '已删除列'}</strong>
            <span>{operatorLabel(filter.operator)}</span>
            <em>{filter.value}</em>
          </div>
          {#if !columns.some((item) => item.id === filter.columnId)}
            <span class="missing-pill">待修复</span>
          {/if}
          <button type="button" aria-label="移除筛选条件" on:click={() => onRemove(filter.id)}>
            <Trash size={13} />
          </button>
        </div>
      {/each}
    </div>
  {:else}
    <div class="empty-filters">
      <span><Funnel size={17} /></span>
      <strong>没有筛选条件</strong>
      <p>添加规则后，表格会立即刷新。</p>
    </div>
  {/if}

  <div class="tip-card">
    <span>i</span>
    <p>筛选会保存在版本记录中。按 <kbd>⌘Z</kbd> 可以撤销最近一次调整。</p>
  </div>
</Drawer>

<style>
  .filter-builder {
    padding: 15px;
    border: 1px solid #e3e6df;
    border-radius: 12px;
    background: #fafbf7;
  }

  .builder-heading {
    display: flex;
    align-items: flex-start;
    gap: 9px;
    margin-bottom: 15px;
  }

  .builder-icon {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 27px;
    height: 27px;
    color: #397558;
    border: 1px solid #dce8de;
    border-radius: 7px;
    background: #fff;
  }

  .builder-heading strong {
    display: block;
    color: #303b36;
    font-size: 11.5px;
    font-weight: 620;
  }

  .builder-heading p {
    margin: 3px 0 0;
    color: #8b948f;
    font-size: 9px;
  }

  .field-label {
    display: block;
    margin-bottom: 5px;
    color: #727d77;
    font-size: 9px;
    font-weight: 600;
  }

  select,
  input {
    width: 100%;
    height: 34px;
    padding: 0 9px;
    color: #35413b;
    font-size: 10.5px;
    border: 1px solid #dddfd8;
    border-radius: 7px;
    outline: none;
    background: #fff;
  }

  select:focus,
  input:focus {
    border-color: #87c9a4;
    box-shadow: 0 0 0 3px rgba(69, 212, 138, 0.09);
  }

  .field-row {
    display: grid;
    grid-template-columns: 122px 1fr;
    gap: 8px;
    margin-top: 11px;
  }

  .add-filter-button {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 6px;
    width: 100%;
    height: 33px;
    margin-top: 12px;
    color: #1f4d39;
    font-size: 10.5px;
    font-weight: 620;
    border: 1px solid #c7e5d4;
    border-radius: 7px;
    background: #eaf8ef;
    cursor: pointer;
  }

  .add-filter-button:hover:not(:disabled) {
    border-color: #a9dcbd;
    background: #e1f5e8;
  }

  .add-filter-button:disabled {
    color: #a0a9a4;
    border-color: #e6e7e2;
    background: #f1f2ee;
  }

  .section-heading {
    display: flex;
    align-items: center;
    gap: 7px;
    margin: 24px 0 10px;
    color: #404b46;
    font-size: 10.5px;
    font-weight: 620;
  }

  .count-pill {
    display: grid;
    place-items: center;
    min-width: 17px;
    height: 17px;
    padding: 0 4px;
    color: #68746d;
    font-size: 8.5px;
    border-radius: 99px;
    background: #ebede8;
  }

  .filter-list {
    display: flex;
    flex-direction: column;
    gap: 6px;
  }

  .filter-row {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 40px;
    padding: 7px 8px;
    border: 1px solid #e7e8e2;
    border-radius: 8px;
    background: #fff;
  }

  .filter-row.missing {
    border-color: #efd7bd;
    background: #fffbf5;
  }

  .filter-grip {
    width: 3px;
    height: 18px;
    border-radius: 3px;
    background: #b7dbc5;
  }

  .missing .filter-grip {
    background: #e9af72;
  }

  .filter-copy {
    display: flex;
    flex: 1;
    align-items: center;
    gap: 5px;
    min-width: 0;
    font-size: 9.5px;
  }

  .filter-copy strong {
    color: #46514b;
    font-weight: 600;
  }

  .filter-copy span {
    color: #9aa19d;
  }

  .filter-copy em {
    max-width: 100px;
    overflow: hidden;
    color: #4d6559;
    font-style: normal;
    font-weight: 550;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .filter-row > button {
    display: grid;
    place-items: center;
    width: 25px;
    height: 25px;
    padding: 0;
    color: #9aa29d;
    border: 0;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
  }

  .filter-row > button:hover {
    color: #a34a4a;
    background: #faecec;
  }

  .missing-pill {
    padding: 2px 5px;
    color: #9b632f;
    font-size: 8px;
    border: 1px solid #efd4b7;
    border-radius: 99px;
    background: #fdf2e5;
  }

  .empty-filters {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 18px;
    color: #88928d;
    text-align: center;
    border: 1px dashed #dfe2db;
    border-radius: 10px;
  }

  .empty-filters > span {
    display: grid;
    place-items: center;
    width: 30px;
    height: 30px;
    margin-bottom: 7px;
    color: #8fa099;
    border-radius: 8px;
    background: #f2f4ef;
  }

  .empty-filters strong {
    color: #58635d;
    font-size: 10px;
    font-weight: 600;
  }

  .empty-filters p {
    margin: 3px 0 0;
    font-size: 9px;
  }

  .tip-card {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 10px;
    margin-top: 22px;
    border: 1px solid #e6e7e1;
    border-radius: 8px;
    background: #f8f8f4;
  }

  .tip-card > span {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 16px;
    height: 16px;
    color: #6c7a72;
    font-size: 9px;
    font-weight: 700;
    border: 1px solid #d7dcd5;
    border-radius: 99px;
  }

  .tip-card p {
    margin: 0;
    color: #808a84;
    font-size: 9px;
    line-height: 1.5;
  }

  kbd {
    padding: 1px 3px;
    font-family: inherit;
    border: 1px solid #d9dcd5;
    border-radius: 3px;
    background: #fff;
  }
</style>
