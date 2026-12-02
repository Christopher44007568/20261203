<script lang="ts">
  import { Check, Clock3, Funnel, RotateCcw } from '@lucide/svelte';
  import Drawer from './Drawer.svelte';
  import type { TableView, ViewConfig, ViewVersion } from '../types';
  import { densityLabel, formatDateTime, formatRelativeTime, operatorLabel } from '../utils';

  export let open = false;
  export let view: TableView;
  export let onRestore: (version: ViewVersion) => void;
  export let onClose: () => void;

  function configSummary(config: ViewConfig): string {
    const parts = [densityLabel(config.density)];
    if (config.sort) parts.push('已排序');
    if (config.filters.length) parts.push(`${config.filters.length} 个筛选`);
    parts.push(`${config.columnOrder.length} 列`);
    return parts.join(' · ');
  }
</script>

<Drawer
  {open}
  title="版本历史"
  subtitle={`${view.name} · 每次保存都会生成一个本地快照`}
  width="410px"
  onClose={onClose}
>
  <div class="current-card">
    <div class="current-top">
      <span class="version-token">v{view.version}</span>
      <span class="current-badge"><Check size={11} /> 当前已保存</span>
    </div>
    <strong>{view.description}</strong>
    <div class="meta-row">
      <span>{configSummary(view.config)}</span>
      <span>{formatRelativeTime(view.updatedAt)}更新</span>
    </div>
  </div>

  <div class="section-title">
    <span>历史快照</span>
    <span>{view.versions.length} 个版本</span>
  </div>

  <div class="timeline">
    {#each view.versions as version, index}
      <article class="version-row">
        <div class="timeline-marker">
          <span class:latest={index === 0}></span>
        </div>
        <div class="version-card">
          <div class="version-heading">
            <div>
              <strong>版本 {version.version}</strong>
              <span>{formatDateTime(version.savedAt)}</span>
            </div>
            <button type="button" on:click={() => onRestore(version)}>
              <RotateCcw size={11} />
              载入
            </button>
          </div>
          <p>{version.note}</p>
          <div class="version-tags">
            <span>{densityLabel(version.config.density)}</span>
            <span>{version.config.columnOrder.length} 列</span>
            {#if version.config.filters.length}
              <span><Funnel size={9} /> {version.config.filters.length}</span>
            {/if}
          </div>
          {#if version.config.filters.length}
            <div class="filter-preview">
              {#each version.config.filters.slice(0, 2) as filter}
                <span>{operatorLabel(filter.operator)} {filter.value}</span>
              {/each}
              {#if version.config.filters.length > 2}
                <span>+{version.config.filters.length - 2}</span>
              {/if}
            </div>
          {/if}
        </div>
      </article>
    {/each}
  </div>

  <div class="storage-note">
    <Clock3 size={14} />
    <div>
      <strong>仅保存在此设备</strong>
      <p>版本与撤销记录写入浏览器本地存储，不会同步到其他成员。</p>
    </div>
  </div>
</Drawer>

<style>
  .current-card {
    padding: 14px;
    border: 1px solid #dce9df;
    border-radius: 11px;
    background:
      radial-gradient(circle at 100% 0%, rgba(185, 243, 208, 0.25), transparent 45%),
      #f8fcf8;
  }

  .current-top {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 11px;
  }

  .version-token {
    display: inline-grid;
    place-items: center;
    height: 24px;
    padding: 0 8px;
    color: #24513a;
    font-family: "SFMono-Regular", Consolas, monospace;
    font-size: 10px;
    font-weight: 700;
    border: 1px solid #c9e2d2;
    border-radius: 6px;
    background: #fff;
  }

  .current-badge {
    display: inline-flex;
    align-items: center;
    gap: 4px;
    color: #3b7b58;
    font-size: 8.5px;
    font-weight: 600;
  }

  .current-card > strong {
    display: block;
    color: #2a3731;
    font-size: 11.5px;
    font-weight: 600;
  }

  .meta-row {
    display: flex;
    justify-content: space-between;
    gap: 10px;
    margin-top: 7px;
    color: #7f8c85;
    font-size: 8.5px;
  }

  .section-title {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 24px 0 12px;
    color: #4c5751;
    font-size: 10px;
    font-weight: 620;
  }

  .section-title span:last-child {
    color: #9aa29e;
    font-size: 8.5px;
    font-weight: 500;
  }

  .timeline {
    display: flex;
    flex-direction: column;
  }

  .version-row {
    display: flex;
    align-items: stretch;
    gap: 9px;
  }

  .timeline-marker {
    position: relative;
    display: flex;
    flex: 0 0 13px;
    justify-content: center;
    padding-top: 16px;
  }

  .timeline-marker::after {
    position: absolute;
    top: 25px;
    bottom: -16px;
    left: 6px;
    width: 1px;
    content: "";
    background: #e1e5df;
  }

  .version-row:last-child .timeline-marker::after {
    display: none;
  }

  .timeline-marker span {
    position: relative;
    z-index: 1;
    width: 7px;
    height: 7px;
    border: 2px solid #f7f7f2;
    border-radius: 50%;
    background: #bfc7c1;
    box-shadow: 0 0 0 1px #d9ded8;
  }

  .timeline-marker span.latest {
    background: #48c680;
    box-shadow: 0 0 0 1px #a9dcbc;
  }

  .version-card {
    flex: 1;
    padding: 11px;
    margin-bottom: 8px;
    border: 1px solid #e6e7e1;
    border-radius: 9px;
    background: #fff;
  }

  .version-heading {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .version-heading > div {
    display: flex;
    align-items: baseline;
    gap: 6px;
  }

  .version-heading strong {
    color: #3b4741;
    font-size: 10px;
    font-weight: 620;
  }

  .version-heading span {
    color: #9aa29d;
    font-size: 8px;
  }

  .version-heading button {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    height: 22px;
    padding: 0 6px;
    color: #52665b;
    font-size: 8px;
    font-weight: 550;
    border: 1px solid #e1e5df;
    border-radius: 5px;
    background: #fbfcf8;
    cursor: pointer;
  }

  .version-heading button:hover {
    color: #28543e;
    border-color: #c7dfd1;
    background: #f3faf5;
  }

  .version-card p {
    margin: 7px 0 8px;
    color: #7b857f;
    font-size: 8.5px;
  }

  .version-tags {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
  }

  .version-tags span {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    padding: 2px 5px;
    color: #758079;
    font-size: 7.5px;
    border-radius: 4px;
    background: #f2f3ef;
  }

  .filter-preview {
    display: flex;
    flex-wrap: wrap;
    gap: 4px;
    padding-top: 8px;
    margin-top: 8px;
    border-top: 1px dashed #e8e9e3;
  }

  .filter-preview span {
    color: #75847b;
    font-size: 7.5px;
  }

  .filter-preview span + span::before {
    content: "·";
    padding-right: 4px;
    color: #b6bdb8;
  }

  .storage-note {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    padding: 11px;
    margin-top: 17px;
    color: #79847e;
    border: 1px solid #e7e8e2;
    border-radius: 9px;
    background: #f8f8f4;
  }

  .storage-note strong {
    display: block;
    color: #5d6862;
    font-size: 9px;
    font-weight: 600;
  }

  .storage-note p {
    margin: 2px 0 0;
    font-size: 8px;
    line-height: 1.45;
  }
</style>
