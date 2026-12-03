import { SAFE_DEFAULT_CONFIG, isPlainObject, removePath, setPath } from './schema';
import { migrateConfig } from './migrations';
import type { ConfigIssue } from './types';

/**
 * Apply a single machine-readable fix to a raw config document.
 * The input is cloned; unknown fields are never dropped unless the fix
 * explicitly removes their path.
 */
export function applyIssueFix(raw: unknown, issue: ConfigIssue): unknown {
  const fix = issue.fix;
  if (!fix) return raw;

  if (fix.kind === 'migrate') {
    return migrateConfig(raw).value;
  }

  if (fix.kind === 'reset-defaults') {
    return structuredClone(SAFE_DEFAULT_CONFIG);
  }

  const next: Record<string, unknown> = isPlainObject(raw) ? structuredClone(raw) : {};
  if (fix.kind === 'set') {
    setPath(next, fix.path, fix.value);
  } else if (fix.kind === 'remove') {
    removePath(next, fix.path);
  }
  return next;
}

export interface BulkFixResult {
  raw: unknown;
  applied: ConfigIssue[];
  skipped: ConfigIssue[];
}

/**
 * Apply every auto-fixable issue (missing fields, type/range/enum/format
 * errors, stale version migration). Unknown-field removals are intentionally
 * excluded: unknown fields stay as diagnostics by default.
 */
export function applyAllSafeFixes(raw: unknown, issues: ConfigIssue[]): BulkFixResult {
  let current = raw;
  const applied: ConfigIssue[] = [];
  const skipped: ConfigIssue[] = [];

  for (const issue of issues) {
    if (!issue.autoFixable || !issue.fix) {
      skipped.push(issue);
      continue;
    }
    try {
      current = applyIssueFix(current, issue);
      applied.push(issue);
    } catch {
      skipped.push(issue);
    }
  }
  return { raw: current, applied, skipped };
}

/** Remove every retained unknown field from a raw document. */
export function removeAllUnknownFields(raw: unknown, paths: string[]): unknown {
  const next: Record<string, unknown> = isPlainObject(raw) ? structuredClone(raw) : {};
  for (const path of paths) removePath(next, path);
  return next;
}

/** Canonical pretty-printed JSON used by the editor and localStorage. */
export function canonicalJson(value: unknown): string {
  return `${JSON.stringify(value, null, 2)}\n`;
}
