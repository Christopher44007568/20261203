import type { MigrationSummary } from "../domain/types";

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("zh-CN").format(value);
}

export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export function formatBytes(bytes: number): string {
  if (bytes < 1_000) return `${bytes} B`;
  if (bytes < 1_000_000) {
    const value = bytes / 1_000;
    return `${value >= 100 ? Math.round(value) : value.toFixed(1)} KB`;
  }
  return `${(bytes / 1_000_000).toFixed(2)} MB`;
}

export function totalAfterMigration(summary: MigrationSummary): number {
  return summary.sourceBytes + summary.targetBytes;
}

export function usagePercent(summary: MigrationSummary): number {
  const quota = 5_000_000;
  return Math.min(100, Math.max(1, (totalAfterMigration(summary) / quota) * 100));
}
