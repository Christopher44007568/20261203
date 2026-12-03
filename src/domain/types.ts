export type LegacyVersion = "1.4";
export type CurrentVersion = "2.0";

export interface WorkspaceProfile {
  name: string;
  owner: string;
  createdAt: string;
}

export interface LegacyProject {
  id: string;
  title: string;
  folder: string;
  color: string;
  sortIndex: number;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LegacyTask {
  id: string;
  projectId: string;
  title: string;
  body: string;
  done: boolean;
  priority: "low" | "normal" | "high";
  labels: string[];
  createdAt: string;
  updatedAt: string;
}

export interface LegacyTag {
  id: string;
  name: string;
  color: string;
}

export interface LegacyView {
  id: string;
  name: string;
  mode: "board" | "list";
  filter: string;
  pinned: boolean;
}

export interface LegacyPreferences {
  theme: string;
  accent: string;
  sidebarWidth: number;
  density: string;
  lastProjectId: string | null;
  weekStartsOn: number;
  notifications: boolean;
  legacyPreview: boolean;
  autoArchiveDays: number;
  reduceMotion: boolean;
  language: string;
  timezone: string;
}

export interface LegacyDraft {
  id: string;
  projectId: string;
  title: string;
  body: string;
  updatedAt: string;
}

export interface LegacyDataset {
  schemaVersion: LegacyVersion;
  workspace: WorkspaceProfile;
  projects: LegacyProject[];
  tasks: LegacyTask[];
  tags: LegacyTag[];
  views: LegacyView[];
  preferences: LegacyPreferences;
  drafts: LegacyDraft[];
}

export interface ProjectV2 {
  id: string;
  spaceId: "personal";
  title: string;
  folder: string;
  color: string;
  order: number;
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface TaskV2 {
  id: string;
  projectId: string;
  title: string;
  blocks: Array<{ type: "text"; value: string }>;
  status: "active" | "completed";
  completedAt: string | null;
  priority: "low" | "normal" | "high";
  tagIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface TagV2 {
  id: string;
  name: string;
  color: string;
}

export interface ViewV2 {
  id: string;
  name: string;
  layout: { mode: "board" | "list"; pinned: boolean };
  query: { legacyFilter: string; normalized: boolean };
}

export interface PreferencesV2 {
  appearance: {
    theme: string;
    accent: string;
    density: string;
    reduceMotion: boolean;
  };
  layout: {
    sidebarWidth: number;
    weekStartsOn: number;
    lastProjectId: string | null;
  };
  behavior: {
    notifications: boolean;
    autoArchiveDays: number;
    language: string;
    timezone: string;
  };
}

export interface DraftV2 {
  id: string;
  projectId: string;
  title: string;
  body: string;
  updatedAt: string;
  mergedFrom: string[];
}

export interface DatasetV2 {
  schemaVersion: CurrentVersion;
  workspace: WorkspaceProfile & { spaceId: "personal" };
  projects: ProjectV2[];
  tasks: TaskV2[];
  tags: TagV2[];
  views: ViewV2[];
  preferences: PreferencesV2;
  drafts: DraftV2[];
  migration: {
    sourceVersion: LegacyVersion;
    migratedAt: string;
    sourceChecksum: string;
  };
}

export interface MigrationSummary {
  projectCount: number;
  folderCount: number;
  taskCount: number;
  tagCount: number;
  viewCount: number;
  preferenceCount: number;
  draftCount: number;
  duplicateDraftCount: number;
  completedTaskCount: number;
  sourceBytes: number;
  targetBytes: number;
  backupBytes: number;
  previewCacheBytes: number;
  totalRecords: number;
}

export interface MigrationRecord {
  id: string;
  completedAt: string;
  fromVersion: LegacyVersion;
  toVersion: CurrentVersion;
  sourceChecksum: string;
  summary: MigrationSummary;
}

export interface BackupRecord {
  id: string;
  version: LegacyVersion;
  createdAt: string;
  checksum: string;
  bytes: number;
}

export type StorePhase = "legacy" | "current" | "empty";

export interface StoreMeta {
  activeVersion: LegacyVersion | CurrentVersion | null;
  backup: BackupRecord | null;
  lastMigration: MigrationRecord | null;
  initializedAt: string | null;
}

export interface StoreSnapshot {
  phase: StorePhase;
  legacy: LegacyDataset | null;
  current: DatasetV2 | null;
  meta: StoreMeta;
}

export interface MigrationPreview {
  summary: MigrationSummary;
  currentData: DatasetV2;
  legacyChecksum: string;
}
