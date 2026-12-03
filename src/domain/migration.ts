import type {
  DatasetV2,
  DraftV2,
  LegacyDataset,
  LegacyDraft,
  MigrationPreview,
  MigrationSummary,
} from "./types";

const encoder = new TextEncoder();

export const LEGACY_VERSION = "1.4" as const;
export const CURRENT_VERSION = "2.0" as const;

export function byteLength(value: unknown): number {
  return encoder.encode(JSON.stringify(value)).byteLength;
}

export function checksum(value: unknown): string {
  const input = JSON.stringify(value);
  let hash = 0x811c9dc5;
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16).padStart(8, "0");
}

export function migratableRecordCount(dataset: LegacyDataset | null): number {
  if (!dataset) return 0;
  return (
    dataset.projects.length +
    dataset.tasks.length +
    dataset.tags.length +
    dataset.views.length +
    dataset.drafts.length
  );
}

export function hasMigratableContent(dataset: LegacyDataset | null): boolean {
  return migratableRecordCount(dataset) > 0;
}

function draftKey(draft: LegacyDraft): string {
  return `${draft.projectId}:${draft.title.trim().toLocaleLowerCase("zh-CN")}`;
}

function mergeDrafts(drafts: LegacyDraft[]): DraftV2[] {
  const groups = new Map<string, LegacyDraft[]>();
  for (const draft of drafts) {
    const key = draftKey(draft);
    const group = groups.get(key) ?? [];
    group.push(draft);
    groups.set(key, group);
  }

  return [...groups.values()].map((group) => {
    const sorted = [...group].sort((left, right) =>
      left.updatedAt.localeCompare(right.updatedAt),
    );
    const latest = sorted.at(-1) ?? group[0];
    return {
      id: latest.id,
      projectId: latest.projectId,
      title: latest.title,
      body: latest.body,
      updatedAt: latest.updatedAt,
      mergedFrom: sorted.map((draft) => draft.id),
    };
  });
}

function countDuplicateDrafts(drafts: LegacyDraft[]): number {
  const uniqueKeys = new Set(drafts.map(draftKey));
  return drafts.length - uniqueKeys.size;
}

function previewCacheBytes(dataset: LegacyDataset): number {
  const completed = dataset.tasks.filter((task) => task.done).length;
  return 1_840_000 + completed * 14_200 + dataset.projects.length * 22_000;
}

export function buildMigrationSummary(
  dataset: LegacyDataset,
  current: DatasetV2,
): MigrationSummary {
  return {
    projectCount: dataset.projects.length,
    folderCount: new Set(dataset.projects.map((project) => project.folder)).size,
    taskCount: dataset.tasks.length,
    tagCount: dataset.tags.length,
    viewCount: dataset.views.length,
    preferenceCount: Object.keys(dataset.preferences).length,
    draftCount: dataset.drafts.length,
    duplicateDraftCount: countDuplicateDrafts(dataset.drafts),
    completedTaskCount: dataset.tasks.filter((task) => task.done).length,
    sourceBytes: byteLength(dataset),
    targetBytes: byteLength(current),
    backupBytes: byteLength(dataset),
    previewCacheBytes: previewCacheBytes(dataset),
    totalRecords:
      dataset.projects.length +
      dataset.tasks.length +
      dataset.tags.length +
      dataset.views.length +
      dataset.drafts.length,
  };
}

export function createMigration(
  dataset: LegacyDataset,
  migratedAt = new Date().toISOString(),
): MigrationPreview {
  if (!hasMigratableContent(dataset)) {
    throw new Error("没有可迁移的本地数据。");
  }

  const sourceChecksum = checksum(dataset);
  const current: DatasetV2 = {
    schemaVersion: CURRENT_VERSION,
    workspace: {
      ...dataset.workspace,
      spaceId: "personal",
    },
    projects: dataset.projects.map((project) => ({
      id: project.id,
      spaceId: "personal",
      title: project.title,
      folder: project.folder,
      color: project.color,
      order: project.sortIndex,
      pinned: project.pinned,
      createdAt: project.createdAt,
      updatedAt: project.updatedAt,
    })),
    tasks: dataset.tasks.map((task) => ({
      id: task.id,
      projectId: task.projectId,
      title: task.title,
      blocks: task.body ? [{ type: "text", value: task.body }] : [],
      status: task.done ? "completed" : "active",
      completedAt: task.done ? task.updatedAt : null,
      priority: task.priority,
      tagIds: [...task.labels],
      createdAt: task.createdAt,
      updatedAt: task.updatedAt,
    })),
    tags: dataset.tags.map((tag) => ({ ...tag })),
    views: dataset.views.map((view) => ({
      id: view.id,
      name: view.name,
      layout: {
        mode: view.mode,
        pinned: view.pinned,
      },
      query: {
        legacyFilter: view.filter,
        normalized: view.filter.trim().length > 0,
      },
    })),
    preferences: {
      appearance: {
        theme: dataset.preferences.theme,
        accent: dataset.preferences.accent,
        density: dataset.preferences.density,
        reduceMotion: dataset.preferences.reduceMotion,
      },
      layout: {
        sidebarWidth: dataset.preferences.sidebarWidth,
        weekStartsOn: dataset.preferences.weekStartsOn,
        lastProjectId: dataset.preferences.lastProjectId,
      },
      behavior: {
        notifications: dataset.preferences.notifications,
        autoArchiveDays: dataset.preferences.autoArchiveDays,
        language: dataset.preferences.language,
        timezone: dataset.preferences.timezone,
      },
    },
    drafts: mergeDrafts(dataset.drafts),
    migration: {
      sourceVersion: LEGACY_VERSION,
      migratedAt,
      sourceChecksum,
    },
  };

  return {
    summary: buildMigrationSummary(dataset, current),
    currentData: current,
    legacyChecksum: sourceChecksum,
  };
}

export function readLegacyCounts(dataset: LegacyDataset): MigrationSummary {
  const current = createMigration(dataset, "1970-01-01T00:00:00.000Z");
  return current.summary;
}
