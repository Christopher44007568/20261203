<script lang="ts">
  import { autoResize } from '../actions/autoResize';
  import type { ListStore } from '../listStore.svelte';
  import type { EditableField, TaskRecord } from '../types';

  interface Props {
    record: TaskRecord;
    store: ListStore;
  }

  let { record, store }: Props = $props();

  const state = $derived(store.getState(record.id));
  const priorityLabel: Record<string, string> = { low: '低', medium: '中', high: '高' };

  function onInput(field: EditableField, event: Event) {
    const target = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    store.updateDraft(record.id, field, target.value);
  }

  function onProgressInput(event: Event) {
    const target = event.currentTarget as HTMLInputElement;
    store.updateDraft(record.id, 'progress', target.value === '' ? Number.NaN : Number(target.value));
  }

  function onSelect(event: Event) {
    const target = event.currentTarget as HTMLSelectElement;
    store.updateDraft(record.id, 'priority', target.value as TaskRecord['priority']);
  }
</script>

<article class="row-card" class:expanded={state.expanded} class:editing={state.editing}>
  <header class="row-header">
    <button
      type="button"
      class="caret"
      aria-expanded={state.expanded}
      aria-label={state.expanded ? '收起详情' : '展开详情'}
      onclick={() => store.toggleExpand(record.id)}
    >
      <span class="caret-icon" class:open={state.expanded}>▸</span>
    </button>

    <div class="row-summary">
      <span class="row-id">{record.id}</span>
      <span class="row-title">{record.title}</span>
      <span class="badge priority-{record.priority}">{priorityLabel[record.priority]}</span>
      <span class="row-owner">{record.owner}</span>
      <span class="row-progress">{record.progress}%</span>
      {#if state.editing}
        <span class="badge editing-badge">编辑中</span>
      {/if}
    </div>

    <div class="row-actions">
      {#if state.editing}
        <button type="button" class="btn primary" disabled={state.saving} onclick={() => store.save(record.id)}>
          {state.saving ? '保存中…' : '保存'}
        </button>
        <button type="button" class="btn" disabled={state.saving} onclick={() => store.cancelEdit(record.id)}>
          取消
        </button>
      {:else}
        <button type="button" class="btn" onclick={() => store.startEdit(record.id)}>编辑</button>
      {/if}
      <button
        type="button"
        class="btn pin-btn"
        class:active={state.pinned}
        aria-pressed={state.pinned}
        onclick={() => store.togglePin(record.id)}
      >
        {state.pinned ? '取消固定' : '固定'}
      </button>
    </div>
  </header>

  {#if state.expanded}
    <div class="detail">
      {#if state.saveError}
        <div class="error-banner" role="alert">{state.saveError}</div>
      {/if}

      {#if state.editing}
        <div class="form-grid">
          <label class="field">
            <span class="field-label">标题</span>
            <input
              type="text"
              class:invalid={Boolean(state.fieldErrors.title)}
              value={state.draft.title}
              aria-invalid={Boolean(state.fieldErrors.title)}
              oninput={(event) => onInput('title', event)}
            />
            {#if state.fieldErrors.title}
              <span class="field-error">{state.fieldErrors.title}</span>
            {/if}
          </label>

          <label class="field">
            <span class="field-label">负责人</span>
            <input
              type="text"
              class:invalid={Boolean(state.fieldErrors.owner)}
              value={state.draft.owner}
              aria-invalid={Boolean(state.fieldErrors.owner)}
              oninput={(event) => onInput('owner', event)}
            />
            {#if state.fieldErrors.owner}
              <span class="field-error">{state.fieldErrors.owner}</span>
            {/if}
          </label>

          <label class="field">
            <span class="field-label">优先级</span>
            <select value={state.draft.priority} onchange={onSelect}>
              <option value="low">低</option>
              <option value="medium">中</option>
              <option value="high">高</option>
            </select>
          </label>

          <label class="field">
            <span class="field-label">进度（0–100）</span>
            <input
              type="number"
              min="0"
              max="100"
              class:invalid={Boolean(state.fieldErrors.progress)}
              value={Number.isNaN(state.draft.progress) ? '' : state.draft.progress}
              aria-invalid={Boolean(state.fieldErrors.progress)}
              oninput={onProgressInput}
            />
            {#if state.fieldErrors.progress}
              <span class="field-error">{state.fieldErrors.progress}</span>
            {/if}
          </label>

          <label class="field field-full">
            <span class="field-label">备注（输入长文本可观察行高变化时的滚动锚定）</span>
            <textarea
              rows="2"
              use:autoResize
              class:invalid={Boolean(state.fieldErrors.notes)}
              value={state.draft.notes}
              aria-invalid={Boolean(state.fieldErrors.notes)}
              oninput={(event) => onInput('notes', event)}
            ></textarea>
            {#if state.fieldErrors.notes}
              <span class="field-error">{state.fieldErrors.notes}</span>
            {/if}
          </label>
        </div>
      {:else}
        <dl class="detail-view">
          <div><dt>标题</dt><dd>{record.title}</dd></div>
          <div><dt>负责人</dt><dd>{record.owner}</dd></div>
          <div><dt>优先级</dt><dd>{priorityLabel[record.priority]}</dd></div>
          <div><dt>进度</dt><dd>{record.progress}%</dd></div>
          <div class="detail-full"><dt>备注</dt><dd>{record.notes}</dd></div>
        </dl>
      {/if}
    </div>
  {/if}
</article>

<style>
  .row-card {
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 10px;
    margin: 0 12px 8px;
    box-shadow: 0 1px 2px rgb(15 23 42 / 6%);
  }
  .row-card.expanded {
    border-color: var(--accent-soft);
  }
  .row-header {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 10px 12px;
    min-height: 44px;
  }
  .caret {
    border: none;
    background: transparent;
    cursor: pointer;
    padding: 4px;
    border-radius: 6px;
    color: var(--text-muted);
  }
  .caret:hover {
    background: var(--surface-hover);
  }
  .caret-icon {
    display: inline-block;
    transition: transform 0.15s ease;
  }
  .caret-icon.open {
    transform: rotate(90deg);
  }
  .row-summary {
    display: flex;
    align-items: center;
    gap: 10px;
    flex: 1;
    min-width: 0;
  }
  .row-id {
    font-family: var(--font-mono);
    font-size: 12px;
    color: var(--text-muted);
  }
  .row-title {
    font-weight: 600;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .badge {
    font-size: 12px;
    padding: 2px 8px;
    border-radius: 999px;
    background: var(--surface-hover);
    color: var(--text-muted);
    white-space: nowrap;
  }
  .priority-low {
    background: #dcfce7;
    color: #166534;
  }
  .priority-medium {
    background: #fef9c3;
    color: #854d0e;
  }
  .priority-high {
    background: #fee2e2;
    color: #991b1b;
  }
  .editing-badge {
    background: var(--accent-soft);
    color: var(--accent);
  }
  .row-owner,
  .row-progress {
    font-size: 13px;
    color: var(--text-muted);
  }
  .row-actions {
    display: flex;
    gap: 6px;
    flex-shrink: 0;
  }
  .btn {
    font-size: 13px;
    padding: 5px 12px;
    border-radius: 8px;
    border: 1px solid var(--border);
    background: var(--surface);
    cursor: pointer;
    color: var(--text);
  }
  .btn:hover:not(:disabled) {
    background: var(--surface-hover);
  }
  .btn:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }
  .btn.primary {
    background: var(--accent);
    border-color: var(--accent);
    color: #fff;
  }
  .btn.primary:hover:not(:disabled) {
    background: var(--accent-strong);
  }
  .pin-btn.active {
    background: var(--accent-soft);
    border-color: var(--accent);
    color: var(--accent);
  }
  .detail {
    padding: 4px 14px 14px 44px;
    border-top: 1px dashed var(--border);
  }
  .form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 12px 16px;
    padding-top: 12px;
  }
  .field {
    display: flex;
    flex-direction: column;
    gap: 4px;
    min-width: 0;
  }
  .field-full {
    grid-column: 1 / -1;
  }
  .field-label {
    font-size: 12px;
    color: var(--text-muted);
  }
  input,
  select,
  textarea {
    font: inherit;
    padding: 7px 10px;
    border: 1px solid var(--border);
    border-radius: 8px;
    background: var(--surface);
    color: var(--text);
    width: 100%;
    box-sizing: border-box;
  }
  textarea {
    resize: none;
    line-height: 1.5;
  }
  input:focus,
  select:focus,
  textarea:focus {
    outline: 2px solid var(--accent-soft);
    border-color: var(--accent);
  }
  input.invalid,
  textarea.invalid {
    border-color: #dc2626;
    background: #fef2f2;
  }
  .field-error {
    font-size: 12px;
    color: #dc2626;
  }
  .error-banner {
    margin-top: 10px;
    padding: 8px 12px;
    border-radius: 8px;
    background: #fef2f2;
    border: 1px solid #fecaca;
    color: #991b1b;
    font-size: 13px;
  }
  .detail-view {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 10px 16px;
    margin: 12px 0 0;
  }
  .detail-view div {
    display: flex;
    gap: 8px;
    min-width: 0;
  }
  .detail-view .detail-full {
    grid-column: 1 / -1;
    flex-direction: column;
    gap: 2px;
  }
  dt {
    color: var(--text-muted);
    font-size: 13px;
    flex-shrink: 0;
  }
  dd {
    margin: 0;
    font-size: 13px;
    word-break: break-word;
  }
  @media (max-width: 720px) {
    .form-grid,
    .detail-view {
      grid-template-columns: 1fr;
    }
    .row-owner,
    .row-progress {
      display: none;
    }
  }
</style>
