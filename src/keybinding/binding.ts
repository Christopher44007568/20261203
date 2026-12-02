import { normalizeCombo, parseCombo } from './normalization';
import { COMMANDS, commandsForScope } from './catalog';
import type {
  BindingRow,
  ConflictInfo,
  OverrideMap,
  ResolvedBinding,
  ScopeId
} from './types';

export function getEffectiveCombo(commandId: string, overrides: OverrideMap): string {
  const command = COMMANDS.find((item) => item.id === commandId);
  if (!command) {
    throw new Error(`未知命令：${commandId}`);
  }
  const override = overrides[command.scopeId]?.[commandId];
  return normalizeCombo(override ?? command.defaultCombo);
}

export function getScopeBindingRows(scopeId: ScopeId, overrides: OverrideMap): BindingRow[] {
  return commandsForScope(scopeId).map((command) => {
    const overrideCombo = overrides[scopeId]?.[command.id] ?? null;
    const defaultCombo = normalizeCombo(command.defaultCombo);
    const effectiveCombo = normalizeCombo(overrideCombo ?? defaultCombo);
    return {
      command,
      defaultCombo,
      effectiveCombo,
      overrideCombo: overrideCombo ? normalizeCombo(overrideCombo) : null,
      isOverridden: overrideCombo !== undefined && overrideCombo !== null
    };
  });
}

export function findSameScopeConflict(
  scopeId: ScopeId,
  commandId: string,
  candidateCombo: string,
  overrides: OverrideMap
): ConflictInfo | null {
  const normalizedCandidate = normalizeCombo(candidateCombo);
  const rows = getScopeBindingRows(scopeId, overrides);

  for (const row of rows) {
    if (row.command.id === commandId) {
      continue;
    }
    if (row.effectiveCombo !== normalizedCandidate) {
      continue;
    }
    const existingOverride = overrides[scopeId]?.[row.command.id];
    return {
      scopeId,
      combo: normalizedCandidate,
      commandId: row.command.id,
      commandTitle: row.command.title,
      source: existingOverride ? 'override' : 'default'
    };
  }
  return null;
}

export function validateCandidateCombo(candidate: string): { ok: true; combo: string } | { ok: false; error: string } {
  try {
    const parsed = parseCombo(candidate);
    return { ok: true, combo: parsed.canonical };
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : '组合键格式无效' };
  }
}

export function getActiveScopePriority(
  activePageId: ScopeId | null,
  openModalId: ScopeId | null
): ScopeId[] {
  if (openModalId) {
    return [openModalId, 'global'];
  }
  if (activePageId) {
    return [activePageId, 'global'];
  }
  return ['global'];
}

export function resolveCombo(
  combo: string,
  activeScopeIds: ScopeId[],
  overrides: OverrideMap
): ResolvedBinding | null {
  const normalized = normalizeCombo(combo);
  for (const scopeId of activeScopeIds) {
    const row = getScopeBindingRows(scopeId, overrides).find((item) => item.effectiveCombo === normalized);
    if (row) {
      return { scopeId, row };
    }
  }
  return null;
}

export function countScopeOverrides(scopeId: ScopeId, overrides: OverrideMap): number {
  return Object.keys(overrides[scopeId] ?? {}).length;
}

export function countAllOverrides(overrides: OverrideMap): number {
  return Object.values(overrides).reduce((total, scopeOverrides) => total + Object.keys(scopeOverrides ?? {}).length, 0);
}

export function sanitizeOverrides(input: unknown): OverrideMap {
  if (!input || typeof input !== 'object') {
    return {};
  }
  const result: OverrideMap = {};
  for (const [scopeId, scopeValue] of Object.entries(input as Record<string, unknown>)) {
    if (!['global', 'page:editor', 'page:dashboard', 'modal:palette', 'modal:settings'].includes(scopeId)) {
      continue;
    }
    if (!scopeValue || typeof scopeValue !== 'object') {
      continue;
    }
    const scopeOverrides: Record<string, string> = {};
    for (const [commandId, combo] of Object.entries(scopeValue as Record<string, unknown>)) {
      const command = COMMANDS.find((item) => item.id === commandId && item.scopeId === scopeId);
      if (!command || typeof combo !== 'string') {
        continue;
      }
      try {
        const canonical = normalizeCombo(combo);
        if (canonical !== normalizeCombo(command.defaultCombo)) {
          scopeOverrides[commandId] = canonical;
        }
      } catch {
        // Ignore persisted invalid bindings.
      }
    }
    if (Object.keys(scopeOverrides).length > 0) {
      result[scopeId as ScopeId] = scopeOverrides;
    }
  }
  return result;
}
