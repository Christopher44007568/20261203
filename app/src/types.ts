export interface RecordItem {
  id: string;
  title: string;
  owner: string;
  status: "open" | "pending" | "closed";
  priority: "low" | "medium" | "high";
  updatedAt: string;
}

export type BatchActionType = "close" | "reopen" | "setPriority";

export interface BatchAction {
  id: string;
  type: BatchActionType;
  label: string;
  payload?: { priority?: RecordItem["priority"] };
  createdAt: string;
  submitted: boolean;
}

export interface PreviewEntry {
  recordId: string;
  recordTitle: string;
  actionLabel: string;
  before: string;
  after: string;
  ok: boolean;
  message?: string;
}

export interface PreviewResult {
  actionId: string;
  ranAt: string;
  entries: PreviewEntry[];
}

export interface InvalidEntry {
  recordId: string;
  reason: string;
  detectedAt: string;
}

/** 可序列化的会话快照 —— 仅存缓存，不含业务数据本体 */
export interface SessionSnapshot {
  version: 1;
  selectedIds: string[];
  actions: BatchAction[];
  previews: PreviewResult[];
  invalid: InvalidEntry[];
  savedAt: string;
}
