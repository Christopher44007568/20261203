export type Density = 'compact' | 'comfortable' | 'spacious';
export type SortDirection = 'asc' | 'desc';
export type ColumnKind = 'text' | 'number' | 'money' | 'status' | 'person' | 'date';

export type FilterOperator =
  | 'contains'
  | 'not_contains'
  | 'equals'
  | 'not_equals'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte';

export interface SortRule {
  columnId: string;
  direction: SortDirection;
}

export interface FilterRule {
  id: string;
  columnId: string;
  operator: FilterOperator;
  value: string;
}

export interface ViewConfig {
  sort: SortRule | null;
  filters: FilterRule[];
  columnOrder: string[];
  density: Density;
}

export interface ColumnDef {
  id: string;
  label: string;
  kind: ColumnKind;
  width: number;
  align?: 'left' | 'right';
}

export interface CustomerRow {
  id: string;
  account: string;
  email: string;
  company: string;
  segment: string;
  status: string;
  plan: string;
  mrr: number;
  owner: string;
  renewal: string;
  region: string;
  [key: string]: string | number;
}

export interface ViewVersion {
  version: number;
  savedAt: string;
  config: ViewConfig;
  note: string;
}

export interface TableView {
  id: string;
  name: string;
  description: string;
  config: ViewConfig;
  defaultConfig: ViewConfig;
  version: number;
  updatedAt: string;
  versions: ViewVersion[];
}

export interface UndoSnapshot {
  id: string;
  label: string;
  at: string;
  views: TableView[];
  columns: ColumnDef[];
  deletedColumns: ColumnDef[];
  activeViewId: string;
  draft: ViewConfig;
  dirty: boolean;
}

export interface PersistedState {
  schemaVersion: 1;
  views: TableView[];
  columns: ColumnDef[];
  deletedColumns: ColumnDef[];
  activeViewId: string;
  draft: ViewConfig;
  dirty: boolean;
  undoStack: UndoSnapshot[];
  redoStack: UndoSnapshot[];
}

export interface MissingReferences {
  columns: string[];
  filters: string[];
  sort: string | null;
}
