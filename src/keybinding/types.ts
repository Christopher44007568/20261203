export const MODIFIER_ORDER = ['Ctrl', 'Alt', 'Shift', 'Meta'] as const;

export type Modifier = (typeof MODIFIER_ORDER)[number];

export interface NormalizedCombo {
  canonical: string;
  modifiers: Modifier[];
  key: string;
}

export type ScopeKind = 'global' | 'page' | 'modal';

export type ScopeId =
  | 'global'
  | 'page:editor'
  | 'page:dashboard'
  | 'modal:palette'
  | 'modal:settings';

export type PageScopeId = 'page:editor' | 'page:dashboard';
export type ModalScopeId = 'modal:palette' | 'modal:settings';

export interface ScopeDef {
  id: ScopeId;
  kind: ScopeKind;
  label: string;
  shortLabel: string;
  description: string;
  anchorSelector: string;
}

export interface CommandDef {
  id: string;
  title: string;
  description: string;
  scopeId: ScopeId;
  defaultCombo: string;
  keywords: string[];
}

export type ScopeOverrides = Partial<Record<string, string>>;
export type OverrideMap = Partial<Record<ScopeId, ScopeOverrides>>;

export interface BindingRow {
  command: CommandDef;
  defaultCombo: string;
  effectiveCombo: string;
  overrideCombo: string | null;
  isOverridden: boolean;
}

export interface ConflictInfo {
  scopeId: ScopeId;
  combo: string;
  commandId: string;
  commandTitle: string;
  source: 'default' | 'override';
}

export interface ResolvedBinding {
  scopeId: ScopeId;
  row: BindingRow;
}

export interface KeyEventRecord {
  id: number;
  at: number;
  combo: string;
  phase: 'captured' | 'dispatched';
  targetLabel: string;
  matchedCommandId: string | null;
  matchedCommandTitle: string | null;
  matchedScopeId: ScopeId | null;
  preventedDefault: boolean;
  propagationStopped: boolean;
}
