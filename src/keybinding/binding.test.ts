import { describe, expect, it } from 'vitest';
import {
  findSameScopeConflict,
  getActiveScopePriority,
  getScopeBindingRows,
  resolveCombo,
  sanitizeOverrides
} from './binding';

describe('same-scope conflict detection', () => {
  it('blocks a candidate that equals another default binding in the same scope', () => {
    const conflict = findSameScopeConflict('page:editor', 'editor.format', 'Ctrl+S', {});
    expect(conflict).not.toBeNull();
    expect(conflict?.commandId).toBe('editor.save');
    expect(conflict?.source).toBe('default');
  });

  it('allows the current command to keep its own binding', () => {
    expect(findSameScopeConflict('global', 'global.palette', 'Ctrl+K', {})).toBeNull();
  });

  it('detects conflicts against saved overrides and normalizes candidate casing', () => {
    const overrides = {
      global: { 'global.theme': 'Ctrl+K' }
    };
    const conflict = findSameScopeConflict('global', 'global.palette', 'ctrl + k', overrides);
    expect(conflict).not.toBeNull();
    expect(conflict?.commandId).toBe('global.theme');
    expect(conflict?.source).toBe('override');
  });

  it('does not treat equal combos in different scopes as conflicts', () => {
    expect(findSameScopeConflict('modal:palette', 'palette.close', 'Escape', {})).toBeNull();
    expect(findSameScopeConflict('modal:settings', 'settings.close', 'Escape', {})).toBeNull();
  });

  it('resolves the active modal scope before the global scope', () => {
    const overrides = {
      'modal:palette': { 'palette.next': 'Ctrl+K' },
      global: { 'global.palette': 'Ctrl+K' }
    };
    const stack = getActiveScopePriority('page:editor', 'modal:palette');
    const resolved = resolveCombo('Ctrl+K', stack, overrides);
    expect(resolved?.scopeId).toBe('modal:palette');
    expect(resolved?.row.command.id).toBe('palette.next');
  });

  it('falls back to default after an override is removed', () => {
    const overrides = {
      'page:dashboard': { 'dashboard.refresh': 'Alt+X' }
    };
    expect(getScopeBindingRows('page:dashboard', overrides)[0].effectiveCombo).toBe('Alt+X');
    const restored = getScopeBindingRows('page:dashboard', {}).find(
      (row) => row.command.id === 'dashboard.refresh'
    );
    expect(restored?.effectiveCombo).toBe('Alt+R');
    expect(restored?.isOverridden).toBe(false);
  });

  it('sanitizes persisted overrides and drops invalid cross-scope records', () => {
    const sanitized = sanitizeOverrides({
      global: { 'global.palette': 'ctrl+shift+p', 'bad.command': 'Ctrl+X', 'global.theme': 'not-a-combo' },
      'page:editor': { 'editor.save': 'Ctrl+S' }
    });
    expect(sanitized.global?.['global.palette']).toBe('Ctrl+Shift+P');
    expect(sanitized.global?.['global.theme']).toBeUndefined();
    expect(sanitized['page:editor']?.['editor.save']).toBeUndefined();
  });
});
