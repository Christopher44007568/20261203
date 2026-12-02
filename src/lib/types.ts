export type Priority = 'low' | 'medium' | 'high';

export interface TaskRecord {
  id: string;
  title: string;
  owner: string;
  priority: Priority;
  progress: number;
  notes: string;
}

export type EditableField = 'title' | 'owner' | 'priority' | 'progress' | 'notes';

export type DraftForm = Pick<TaskRecord, EditableField>;

export type FieldErrors = Partial<Record<EditableField, string>>;

export interface RowState {
  expanded: boolean;
  pinned: boolean;
  editing: boolean;
  draft: DraftForm;
  fieldErrors: FieldErrors;
  saveError: string | null;
  saving: boolean;
}

export interface PersistedState {
  version: 1;
  expandedIds: string[];
  pinnedIds: string[];
  editingIds: string[];
  drafts: Record<string, DraftForm>;
}

export type RowStateMap = Record<string, RowState>;
