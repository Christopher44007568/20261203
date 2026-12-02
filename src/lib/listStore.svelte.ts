import { saveRecord, ValidationError } from './api';
import { toDraft } from './data';
import { loadPersisted, persistRows } from './persistence';
import type { DraftForm, EditableField, RowState, RowStateMap, TaskRecord } from './types';

function createRowState(record: TaskRecord): RowState {
  return {
    expanded: false,
    pinned: false,
    editing: false,
    draft: toDraft(record),
    fieldErrors: {},
    saveError: null,
    saving: false,
  };
}

export class ListStore {
  // 使用普通对象（而非 Map）承载状态：Svelte 5 对 Map 的深度代理
  // 在 jsdom 测试运行时下不会派发更新，普通对象/数组在浏览器与测试中行为一致。
  records: TaskRecord[] = $state([]);
  rows: RowStateMap = $state({});
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor(records: TaskRecord[]) {
    this.records = [...records];
    const rows: RowStateMap = {};
    for (const record of records) {
      rows[record.id] = createRowState(record);
    }
    this.restore(rows);
    this.rows = rows;
  }

  private restore(rows: RowStateMap) {
    const persisted = loadPersisted();
    if (!persisted) return;
    for (const id of persisted.expandedIds) {
      rows[id].expanded = true;
    }
    for (const id of persisted.pinnedIds) {
      rows[id].pinned = true;
    }
    for (const id of persisted.editingIds) {
      const state = rows[id];
      state.editing = true;
      state.expanded = true;
      const draft = persisted.drafts[id];
      if (draft) state.draft = { ...state.draft, ...draft };
    }
  }

  /** 草稿是高频更新，防抖后一次性写入 sessionStorage。 */
  schedulePersist() {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => {
      persistRows(this.rows);
      this.saveTimer = null;
    }, 150);
  }

  getRecord(id: string): TaskRecord {
    return this.records.find((record) => record.id === id)!;
  }

  getState(id: string): RowState {
    return this.rows[id];
  }

  toggleExpand(id: string) {
    const state = this.getState(id);
    state.expanded = !state.expanded;
    this.schedulePersist();
  }

  togglePin(id: string) {
    const state = this.getState(id);
    state.pinned = !state.pinned;
    this.schedulePersist();
  }

  startEdit(id: string) {
    const state = this.getState(id);
    state.editing = true;
    state.expanded = true;
    state.draft = toDraft(this.getRecord(id));
    state.fieldErrors = {};
    state.saveError = null;
    this.schedulePersist();
  }

  cancelEdit(id: string) {
    const state = this.getState(id);
    state.editing = false;
    state.draft = toDraft(this.getRecord(id));
    state.fieldErrors = {};
    state.saveError = null;
    this.schedulePersist();
  }

  updateDraft(id: string, field: EditableField, value: string | number) {
    const state = this.getState(id);
    (state.draft as Record<EditableField, string | number>)[field] = value;
    if (state.fieldErrors[field]) {
      const next = { ...state.fieldErrors };
      delete next[field];
      state.fieldErrors = next;
    }
    this.schedulePersist();
  }

  async save(id: string): Promise<boolean> {
    const state = this.getState(id);
    if (state.saving) return false;
    state.saving = true;
    state.saveError = null;
    try {
      const saved = await saveRecord(this.getRecord(id), state.draft);
      const index = this.records.findIndex((record) => record.id === id);
      this.records[index] = saved;
      state.editing = false;
      state.fieldErrors = {};
      state.draft = toDraft(saved);
      this.schedulePersist();
      return true;
    } catch (error) {
      // 保存失败：保持编辑态，错误落到具体字段或行级提示。
      if (error instanceof ValidationError) {
        state.fieldErrors = { ...error.fieldErrors };
        state.saveError = '部分字段未通过校验，请修正后重新保存';
      } else {
        state.saveError = error instanceof Error ? error.message : '保存失败，请稍后重试';
      }
      state.editing = true;
      return false;
    } finally {
      state.saving = false;
    }
  }

  get pinnedRecords(): TaskRecord[] {
    return this.records.filter((record) => this.rows[record.id]?.pinned);
  }

  get normalRecords(): TaskRecord[] {
    return this.records.filter((record) => !this.rows[record.id]?.pinned);
  }
}
