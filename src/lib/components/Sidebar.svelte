<script lang="ts">
  import {
    ChevronDown,
    CloudCheck,
    Copy,
    Database,
    LayoutList,
    Pencil,
    Plus,
    RotateCcw,
    Table2,
    TriangleExclamationPoint,
  } from '@lucide/svelte';
  import type { ColumnDef, TableView } from '../types';
  import { densityLabel, getMissingReferences, missingReferenceCount } from '../utils';

  export let views: TableView[];
  export let columns: ColumnDef[];
  export let activeViewId: string;
  export let onSelect: (id: string) => void;
  export let onDuplicate: () => void;
  export let onRename: () => void;
  export let onReset: () => void;
  export let onNew: () => void;

  function hasMissing(view: TableView): boolean {
    return missingReferenceCount(getMissingReferences(view.config, columns)) > 0;
  }

  function missingCount(view: TableView): number {
    return missingReferenceCount(getMissingReferences(view.config, columns));
  }
</script>

<aside class="sidebar">
  <div class="brand">
    <div class="brand-mark" aria-hidden="true">
      <span></span><span></span><span></span>
    </div>
    <div class="brand-copy">
      <strong>Vista</strong>
      <span>TABLE VIEWS</span>
    </div>
  </div>

  <button class="workspace-switcher" type="button">
    <span class="workspace-avatar">M</span>
    <span class="workspace-copy">
      <strong>Morrow Studio</strong>
      <small>增长团队 · 8 位成员</small>
    </span>
    <ChevronDown size={15} strokeWidth={2} />
  </button>

  <div class="nav-section">
    <p class="eyebrow">数据源</p>
    <button class="source-item active" type="button">
      <span class="source-icon"><Database size={15} /></span>
      <span>客户营收</span>
      <span class="source-count">14</span>
    </button>
    <button class="source-item" type="button">
      <span class="source-icon"><LayoutList size={15} /></span>
      <span>产品使用</span>
      <span class="source-count">32</span>
    </button>
  </div>

  <div class="views-heading">
    <div>
      <p class="eyebrow">表格视图</p>
      <span>{views.length} 个已保存</span>
    </div>
    <button class="add-view" type="button" title="新建视图" on:click={onNew}>
      <Plus size={16} />
    </button>
  </div>

  <nav class="view-list" aria-label="已保存的表格视图">
    {#each views as view, index}
      <button
        class:active={view.id === activeViewId}
        class:has-warning={hasMissing(view)}
        class="view-item"
        type="button"
        on:click={() => onSelect(view.id)}
      >
        <span class="view-glyph"><Table2 size={15} strokeWidth={1.8} /></span>
        <span class="view-info">
          <strong>{view.name}</strong>
          <small>
            v{view.version} · {densityLabel(view.config.density)}
          </small>
        </span>
        {#if hasMissing(view)}
          <span class="warning-badge" title="引用了已删除列">
            <TriangleExclamationPoint size={14} />
            <span>{missingCount(view)}</span>
          </span>
        {:else}
          <span class="view-index">{String(index + 1).padStart(2, '0')}</span>
        {/if}
      </button>
    {/each}
  </nav>

  <div class="view-actions" aria-label="当前视图操作">
    <button type="button" on:click={onDuplicate}>
      <Copy size={14} />
      <span>复制视图</span>
      <kbd>⌘D</kbd>
    </button>
    <button type="button" on:click={onRename}>
      <Pencil size={14} />
      <span>重命名</span>
    </button>
    <button type="button" on:click={onReset}>
      <RotateCcw size={14} />
      <span>恢复默认</span>
    </button>
  </div>

  <div class="sidebar-footer">
    <div class="local-note">
      <span class="local-icon"><CloudCheck size={15} /></span>
      <span>
        <strong>本地持久化</strong>
        <small>配置与撤销记录已保存</small>
      </span>
      <span class="pulse-dot"></span>
    </div>
    <div class="user-row">
      <span class="user-avatar">林</span>
      <span>
        <strong>林夏</strong>
        <small>空间管理员</small>
      </span>
      <span class="shortcut-hint">⌘K</span>
    </div>
  </div>
</aside>

<style>
  .sidebar {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 262px;
    min-width: 262px;
    height: 100%;
    padding: 22px 14px 14px;
    overflow: hidden;
    color: #eff5f1;
    background:
      radial-gradient(circle at 18% 5%, rgba(87, 199, 138, 0.13), transparent 28%),
      linear-gradient(180deg, #14201d 0%, #111a18 100%);
  }

  .sidebar::after {
    position: absolute;
    inset: 0;
    z-index: 0;
    pointer-events: none;
    content: "";
    opacity: 0.04;
    background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 180 180' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.8' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='.8'/%3E%3C/svg%3E");
  }

  .sidebar > * {
    position: relative;
    z-index: 1;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 11px;
    height: 38px;
    padding: 0 7px;
    margin-bottom: 22px;
  }

  .brand-mark {
    position: relative;
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 2px;
    width: 33px;
    height: 33px;
    padding: 7px;
    border-radius: 10px;
    background: var(--mint);
    box-shadow: 0 7px 20px rgba(87, 199, 138, 0.2);
    transform: rotate(-2deg);
  }

  .brand-mark span {
    align-self: end;
    height: 100%;
    border-radius: 2px;
    background: #1a2924;
  }

  .brand-mark span:nth-child(2) {
    height: 72%;
  }

  .brand-mark span:nth-child(3) {
    height: 42%;
  }

  .brand-copy {
    display: flex;
    flex-direction: column;
    gap: 1px;
  }

  .brand-copy strong {
    font-family: "Avenir Next", "Inter", sans-serif;
    font-size: 19px;
    font-weight: 680;
    letter-spacing: -0.04em;
  }

  .brand-copy span {
    color: #85948e;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.18em;
  }

  .workspace-switcher {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    padding: 9px;
    color: #eef4f0;
    text-align: left;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.035);
    cursor: pointer;
    transition: 160ms ease;
  }

  .workspace-switcher:hover {
    border-color: rgba(255, 255, 255, 0.15);
    background: rgba(255, 255, 255, 0.06);
  }

  .workspace-avatar {
    display: grid;
    place-items: center;
    width: 29px;
    height: 29px;
    color: #17231f;
    font-size: 12px;
    font-weight: 750;
    border-radius: 8px;
    background: #f0b987;
  }

  .workspace-copy {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 1px;
  }

  .workspace-copy strong {
    overflow: hidden;
    font-size: 12.5px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .workspace-copy small {
    color: #87958f;
    font-size: 9.5px;
  }

  .nav-section {
    padding: 21px 4px 17px;
    border-bottom: 1px solid rgba(255, 255, 255, 0.065);
  }

  .eyebrow {
    padding: 0 7px;
    margin: 0 0 8px;
    color: #74847d;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.13em;
    text-transform: uppercase;
  }

  .source-item {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 34px;
    padding: 0 8px;
    color: #aab5b0;
    font-size: 12px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    cursor: pointer;
  }

  .source-item:hover {
    color: #e9efec;
    background: rgba(255, 255, 255, 0.04);
  }

  .source-item.active {
    color: #f2f7f4;
    background: rgba(185, 243, 208, 0.07);
  }

  .source-icon {
    display: grid;
    place-items: center;
    width: 23px;
    height: 23px;
    color: #92a79e;
    border: 1px solid rgba(255, 255, 255, 0.08);
    border-radius: 6px;
    background: rgba(255, 255, 255, 0.035);
  }

  .source-item.active .source-icon {
    color: var(--mint);
    border-color: rgba(185, 243, 208, 0.13);
  }

  .source-item > span:nth-child(2) {
    flex: 1;
    text-align: left;
  }

  .source-count {
    color: #788a82;
    font-size: 10px;
    font-variant-numeric: tabular-nums;
  }

  .views-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 20px 7px 6px;
  }

  .views-heading .eyebrow {
    padding: 0;
    margin-bottom: 2px;
  }

  .views-heading > div > span {
    color: #66766f;
    font-size: 9.5px;
  }

  .add-view {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    padding: 0;
    color: #a5b3ad;
    border: 1px solid rgba(255, 255, 255, 0.09);
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.035);
    cursor: pointer;
  }

  .add-view:hover {
    color: var(--mint);
    border-color: rgba(185, 243, 208, 0.25);
  }

  .view-list {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 3px;
    min-height: 100px;
    padding: 2px 0 10px;
    overflow-y: auto;
  }

  .view-item {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    min-height: 48px;
    padding: 7px 8px;
    color: #aeb9b4;
    text-align: left;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    cursor: pointer;
    transition: 140ms ease;
  }

  .view-item:hover {
    color: #eef4f0;
    background: rgba(255, 255, 255, 0.04);
  }

  .view-item.active {
    color: #f4faf6;
    border-color: rgba(185, 243, 208, 0.11);
    background: linear-gradient(90deg, rgba(185, 243, 208, 0.12), rgba(185, 243, 208, 0.045));
    box-shadow: inset 3px 0 var(--mint);
  }

  .view-glyph {
    display: grid;
    flex: 0 0 auto;
    place-items: center;
    width: 28px;
    height: 28px;
    color: #7f9088;
    border-radius: 7px;
    background: rgba(255, 255, 255, 0.045);
  }

  .view-item.active .view-glyph {
    color: #1a2b24;
    background: var(--mint);
  }

  .view-item.has-warning:not(.active) .view-glyph {
    color: #e6a068;
  }

  .view-info {
    display: flex;
    flex: 1;
    flex-direction: column;
    min-width: 0;
    gap: 2px;
  }

  .view-info strong {
    overflow: hidden;
    font-size: 11.5px;
    font-weight: 560;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .view-info small {
    color: #697972;
    font-size: 9.5px;
    font-variant-numeric: tabular-nums;
  }

  .view-item.active .view-info small {
    color: #97aa9f;
  }

  .view-index {
    color: #596861;
    font-size: 9px;
    font-variant-numeric: tabular-nums;
  }

  .warning-badge {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 5px;
    color: #f2b078;
    font-size: 9px;
    font-weight: 650;
    border: 1px solid rgba(242, 155, 88, 0.25);
    border-radius: 999px;
    background: rgba(242, 155, 88, 0.09);
  }

  .view-actions {
    padding: 7px 4px 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.065);
  }

  .view-actions button {
    display: flex;
    align-items: center;
    gap: 9px;
    width: 100%;
    height: 30px;
    padding: 0 8px;
    color: #8f9e97;
    font-size: 10.5px;
    border: 0;
    border-radius: 7px;
    background: transparent;
    cursor: pointer;
  }

  .view-actions button:hover {
    color: #eef4f0;
    background: rgba(255, 255, 255, 0.045);
  }

  .view-actions button span {
    flex: 1;
    text-align: left;
  }

  .view-actions kbd {
    color: #5f6e67;
    font-family: inherit;
    font-size: 8.5px;
  }

  .sidebar-footer {
    padding-top: 10px;
    border-top: 1px solid rgba(255, 255, 255, 0.065);
  }

  .local-note {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 8px;
    border: 1px solid rgba(185, 243, 208, 0.09);
    border-radius: 9px;
    background: rgba(185, 243, 208, 0.04);
  }

  .local-icon {
    display: grid;
    place-items: center;
    width: 26px;
    height: 26px;
    color: var(--mint);
    border-radius: 7px;
    background: rgba(185, 243, 208, 0.08);
  }

  .local-note > span:nth-child(2) {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 1px;
  }

  .local-note strong {
    color: #cbd7d1;
    font-size: 9.5px;
    font-weight: 600;
  }

  .local-note small {
    color: #64756d;
    font-size: 8.5px;
  }

  .pulse-dot {
    width: 6px;
    height: 6px;
    border-radius: 99px;
    background: var(--mint-strong);
    box-shadow: 0 0 0 4px rgba(69, 212, 138, 0.09);
  }

  .user-row {
    display: flex;
    align-items: center;
    gap: 8px;
    padding: 11px 6px 2px;
  }

  .user-avatar {
    display: grid;
    place-items: center;
    width: 27px;
    height: 27px;
    color: #2b2018;
    font-size: 10px;
    font-weight: 650;
    border-radius: 50%;
    background: #dcb696;
  }

  .user-row > span:nth-child(2) {
    display: flex;
    flex: 1;
    flex-direction: column;
    gap: 1px;
  }

  .user-row strong {
    color: #c8d2cd;
    font-size: 9.5px;
    font-weight: 550;
  }

  .user-row small {
    color: #63736c;
    font-size: 8.5px;
  }

  .shortcut-hint {
    padding: 2px 5px;
    color: #607169;
    font-size: 8px;
    border: 1px solid rgba(255, 255, 255, 0.07);
    border-radius: 4px;
  }
</style>
