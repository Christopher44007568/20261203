<script lang="ts">
  import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    GripVertical,
    Inbox,
    MoveRight,
  } from '@lucide/svelte';
  import type { ColumnDef, CustomerRow, Density, SortRule } from '../types';
  import {
    formatDate,
    formatMoney,
    initials,
    segmentTone,
    statusTone,
  } from '../utils';

  export let columns: ColumnDef[];
  export let rows: CustomerRow[];
  export let sort: SortRule | null;
  export let density: Density;
  export let search: string;
  export let onSort: (columnId: string) => void;
  export let onMoveColumn: (sourceId: string, targetId: string) => void;

  let draggingColumn: string | null = null;
  let dropTarget: string | null = null;
  let wasDragging = false;

  function sortDirection(columnId: string): 'asc' | 'desc' | null {
    return sort?.columnId === columnId ? sort.direction : null;
  }

  function handleSort(columnId: string) {
    if (wasDragging) {
      wasDragging = false;
      return;
    }
    onSort(columnId);
  }

  function handleDragStart(event: DragEvent, columnId: string) {
    draggingColumn = columnId;
    wasDragging = true;
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.setData('text/plain', columnId);
    }
  }

  function handleDragOver(event: DragEvent, columnId: string) {
    if (!draggingColumn || draggingColumn === columnId) return;
    event.preventDefault();
    dropTarget = columnId;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  function handleDrop(event: DragEvent, columnId: string) {
    event.preventDefault();
    if (draggingColumn && draggingColumn !== columnId) {
      onMoveColumn(draggingColumn, columnId);
    }
    draggingColumn = null;
    dropTarget = null;
    window.setTimeout(() => {
      wasDragging = false;
    }, 0);
  }

  function handleDragEnd() {
    draggingColumn = null;
    dropTarget = null;
    window.setTimeout(() => {
      wasDragging = false;
    }, 0);
  }

  $: totalWidth = columns.reduce((total, column) => total + column.width, 0) + 52;
</script>

<div class="table-shell density-{density}">
  <div class="table-scroll">
    <table style:min-width="{totalWidth}px">
      <thead>
        <tr>
          <th class="select-cell">
            <span class="checkbox-mock" aria-hidden="true"></span>
          </th>
          {#each columns as column}
            <th
              class:drag-over={dropTarget === column.id}
              class:is-sorted={sort?.columnId === column.id}
              style:width="{column.width}px"
              draggable="true"
              on:dragstart={(event) => handleDragStart(event, column.id)}
              on:dragover={(event) => handleDragOver(event, column.id)}
              on:drop={(event) => handleDrop(event, column.id)}
              on:dragend={handleDragEnd}
            >
              <button class="header-button" type="button" on:click={() => handleSort(column.id)}>
                <span class="column-label">{column.label}</span>
                {#if sortDirection(column.id) === 'asc'}
                  <ArrowUp size={12} strokeWidth={2.4} class="sort-icon active" />
                {:else if sortDirection(column.id) === 'desc'}
                  <ArrowDown size={12} strokeWidth={2.4} class="sort-icon active" />
                {:else}
                  <ArrowUpDown size={11} strokeWidth={2} class="sort-icon" />
                {/if}
                <span class="drag-handle" aria-hidden="true"><GripVertical size={12} /></span>
              </button>
            </th>
          {/each}
          <th class="actions-cell" aria-label="行操作"></th>
        </tr>
      </thead>
      <tbody>
        {#each rows as row, index (row.id)}
          <tr>
            <td class="select-cell">
              <button class="checkbox-mock" type="button" aria-label={`选择 ${row.account}`}></button>
            </td>
            {#each columns as column}
              <td class:number-cell={column.kind === 'money'} class:person-cell={column.kind === 'person'}>
                {#if column.id === 'account'}
                  <div class="account-cell">
                    <span class="avatar avatar-{index % 5}">{initials(row.account)}</span>
                    <span class="account-copy">
                      <strong>{row.account}</strong>
                      <small>{row.email}</small>
                    </span>
                  </div>
                {:else if column.id === 'company'}
                  <span class="company-name">{row.company}</span>
                {:else if column.id === 'segment'}
                  <span class="badge segment-{segmentTone(row.segment)}">{row.segment}</span>
                {:else if column.id === 'status'}
                  <span class="status-badge status-{statusTone(row.status)}">
                    <span class="status-dot"></span>
                    {row.status}
                  </span>
                {:else if column.id === 'plan'}
                  <span class="plan-tag">{row.plan}</span>
                {:else if column.kind === 'money'}
                  <span class="money-value">{formatMoney(Number(row[column.id]))}</span>
                {:else if column.kind === 'person'}
                  <span class="owner-cell">
                    <span class="owner-avatar">{initials(String(row[column.id]))}</span>
                    {row[column.id]}
                  </span>
                {:else if column.kind === 'date'}
                  <span class="date-value">{formatDate(String(row[column.id]))}</span>
                {:else if column.id === 'region'}
                  <span class="region-value">{row.region}</span>
                {:else}
                  <span>{row[column.id]}</span>
                {/if}
              </td>
            {/each}
            <td class="actions-cell">
              <button class="row-menu" type="button" aria-label={`打开 ${row.account} 的操作菜单`}>
                <MoveRight size={13} />
              </button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    {#if !rows.length}
      <div class="empty-state">
        <span class="empty-icon"><Inbox size={22} /></span>
        <strong>没有匹配的记录</strong>
        <p>{search ? `没有找到包含“${search}”的结果` : '请调整当前筛选条件后重试'}</p>
      </div>
    {/if}
  </div>
</div>

<style>
  .table-shell {
    flex: 1;
    min-height: 0;
    overflow: hidden;
    border-top: 1px solid var(--line);
  }

  .table-scroll {
    width: 100%;
    height: 100%;
    overflow: auto;
  }

  table {
    width: 100%;
    border-spacing: 0;
    border-collapse: separate;
    table-layout: fixed;
  }

  thead {
    position: sticky;
    top: 0;
    z-index: 3;
  }

  th {
    height: 41px;
    padding: 0 10px;
    color: #737c78;
    font-size: 9.5px;
    font-weight: 650;
    text-align: left;
    white-space: nowrap;
    background: #f8f8f4;
    border-bottom: 1px solid var(--line);
    transition: background 120ms ease;
  }

  th.drag-over {
    background: #edf8f0;
    box-shadow: inset 0 -2px #45d48a;
  }

  th.is-sorted {
    color: #2d4f41;
    background: #f2f8f3;
  }

  .header-button {
    display: flex;
    align-items: center;
    gap: 5px;
    width: 100%;
    height: 100%;
    padding: 0;
    color: inherit;
    font: inherit;
    text-align: inherit;
    border: 0;
    background: transparent;
    cursor: pointer;
  }

  .column-label {
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .sort-icon {
    color: #b4bab6;
    transition: 120ms ease;
  }

  .sort-icon.active {
    color: #2e7c58;
  }

  .drag-handle {
    display: flex;
    margin-left: auto;
    color: #c4c8c3;
    opacity: 0;
  }

  th:hover .drag-handle {
    opacity: 1;
  }

  .select-cell {
    width: 40px;
    padding: 0 0 0 16px;
  }

  .checkbox-mock {
    display: inline-block;
    width: 13px;
    height: 13px;
    border: 1px solid #ccd0ca;
    border-radius: 4px;
    background: #fff;
  }

  button.checkbox-mock {
    padding: 0;
    cursor: pointer;
  }

  button.checkbox-mock:hover {
    border-color: #8a9992;
    background: #f4faf5;
  }

  .actions-cell {
    width: 52px;
    padding: 0;
  }

  td {
    height: 54px;
    padding: 0 10px;
    overflow: hidden;
    color: #3b4541;
    font-size: 11.5px;
    border-bottom: 1px solid #efeee9;
    background: #fffefb;
    transition: background 100ms ease;
  }

  tr:last-child td {
    border-bottom: 0;
  }

  tbody tr:hover td {
    background: #fafbf7;
  }

  .density-compact td {
    height: 40px;
  }

  .density-compact .account-copy small {
    display: none;
  }

  .density-spacious td {
    height: 66px;
  }

  .account-cell {
    display: flex;
    align-items: center;
    gap: 9px;
    min-width: 0;
  }

  .avatar,
  .owner-avatar {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 28px;
    height: 28px;
    color: #234139;
    font-size: 9px;
    font-weight: 650;
    border-radius: 8px;
    background: #d8efdf;
  }

  .avatar-1 {
    color: #56412b;
    background: #f3dfc6;
  }

  .avatar-2 {
    color: #424267;
    background: #e2e0f4;
  }

  .avatar-3 {
    color: #5b3640;
    background: #f0dade;
  }

  .avatar-4 {
    color: #344c5b;
    background: #dce8ee;
  }

  .account-copy {
    display: flex;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  .account-copy strong,
  .company-name {
    overflow: hidden;
    color: #26302c;
    font-size: 11.5px;
    font-weight: 580;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .account-copy small {
    overflow: hidden;
    color: #939b97;
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    height: 21px;
    padding: 0 7px;
    font-size: 9.5px;
    font-weight: 550;
    border-radius: 5px;
  }

  .segment-violet {
    color: #5c49a4;
    background: #efecfb;
  }

  .segment-blue {
    color: #315e7d;
    background: #e8f2f8;
  }

  .segment-sand {
    color: #78604c;
    background: #f4eee6;
  }

  .status-badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    font-size: 10px;
    font-weight: 550;
    white-space: nowrap;
  }

  .status-dot {
    width: 5px;
    height: 5px;
    border-radius: 99px;
  }

  .status-positive {
    color: #26724e;
  }

  .status-positive .status-dot {
    background: #43bd7d;
    box-shadow: 0 0 0 3px #e6f7ed;
  }

  .status-info {
    color: #2e6286;
  }

  .status-info .status-dot {
    background: #65a7d5;
    box-shadow: 0 0 0 3px #eaf4fa;
  }

  .status-warning {
    color: #98602d;
  }

  .status-warning .status-dot {
    background: #e2a153;
    box-shadow: 0 0 0 3px #faf1e4;
  }

  .status-danger {
    color: #9b4747;
  }

  .status-danger .status-dot {
    background: #d76a6a;
    box-shadow: 0 0 0 3px #f9eaea;
  }

  .status-neutral {
    color: #66716c;
  }

  .status-neutral .status-dot {
    background: #9aa39f;
    box-shadow: 0 0 0 3px #f0f2f0;
  }

  .plan-tag {
    display: inline-flex;
    align-items: center;
    height: 21px;
    padding: 0 7px;
    color: #55625c;
    font-size: 9.5px;
    font-weight: 550;
    border: 1px solid #e5e6e0;
    border-radius: 5px;
    background: #fafaf6;
  }

  .money-value {
    color: #27312d;
    font-size: 11px;
    font-weight: 620;
    font-variant-numeric: tabular-nums;
    letter-spacing: -0.01em;
  }

  .number-cell {
    text-align: right;
  }

  .number-cell .header-button {
    justify-content: flex-end;
  }

  .person-cell {
    white-space: nowrap;
  }

  .owner-cell {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    color: #47524d;
    font-size: 10.5px;
  }

  .owner-avatar {
    width: 20px;
    height: 20px;
    color: #48544e;
    font-size: 7px;
    border: 1px solid #dfe4df;
    border-radius: 50%;
    background: #f0f4ef;
  }

  .date-value,
  .region-value {
    color: #5b6560;
    font-size: 10.5px;
    font-variant-numeric: tabular-nums;
  }

  .row-menu {
    display: grid;
    place-items: center;
    width: 25px;
    height: 25px;
    padding: 0;
    color: #9ba29e;
    border: 0;
    border-radius: 6px;
    background: transparent;
    cursor: pointer;
    opacity: 0;
  }

  tr:hover .row-menu {
    opacity: 1;
  }

  .row-menu:hover {
    color: #39453f;
    background: #eff1ec;
  }

  .empty-state {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    min-height: 280px;
    color: #7b8580;
  }

  .empty-icon {
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    margin-bottom: 12px;
    color: #7c8d84;
    border: 1px solid #e2e5df;
    border-radius: 13px;
    background: #f7f8f4;
  }

  .empty-state strong {
    color: #3d4843;
    font-size: 12px;
    font-weight: 600;
  }

  .empty-state p {
    margin: 4px 0 0;
    font-size: 10.5px;
  }
</style>
