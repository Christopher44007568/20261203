import { describe, expect, it } from 'vitest';
import { normalizeCombo, normalizeKeyboardEvent, parseCombo } from './normalization';

describe('normalizeCombo', () => {
  it('orders modifiers with a fixed canonical sequence', () => {
    expect(normalizeCombo('shift + cmd + ctrl + k')).toBe('Ctrl+Shift+Meta+K');
    expect(normalizeCombo('Option+Shift+P')).toBe('Alt+Shift+P');
    expect(normalizeCombo('control+alt+delete')).toBe('Ctrl+Alt+Delete');
  });

  it('normalizes primary-key case and aliases', () => {
    expect(normalizeCombo('ctrl + k')).toBe('Ctrl+K');
    expect(normalizeCombo('CMD + shift + p')).toBe('Shift+Meta+P');
    expect(normalizeCombo('Ctrl + Space')).toBe('Ctrl+Space');
    expect(normalizeCombo('ctrl+slash')).toBe('Ctrl+/');
  });

  it('accepts punctuation and function keys', () => {
    expect(normalizeCombo('Alt+/')).toBe('Alt+/');
    expect(normalizeCombo('Shift+F12')).toBe('Shift+F12');
    expect(normalizeCombo('ctrl+,')).toBe('Ctrl+,');
  });

  it('rejects empty and modifier-only combinations', () => {
    expect(() => parseCombo('Ctrl+Shift')).toThrow('非修饰键');
    expect(() => parseCombo('   ')).toThrow('不能为空');
    expect(() => parseCombo('Ctrl+K+P')).toThrow('一个组合键只能包含一个主键');
  });

  it('normalizes keyboard events from physical codes', () => {
    const event = {
      key: 'k',
      code: 'KeyK',
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      metaKey: false
    } as unknown as KeyboardEvent;
    expect(normalizeKeyboardEvent(event)?.canonical).toBe('Ctrl+K');

    const shifted = {
      key: 'K',
      code: 'KeyK',
      ctrlKey: false,
      altKey: false,
      shiftKey: true,
      metaKey: false
    } as unknown as KeyboardEvent;
    expect(normalizeKeyboardEvent(shifted)?.canonical).toBe('Shift+K');

    const modifierOnly = {
      key: 'Control',
      code: 'ControlLeft',
      ctrlKey: true,
      altKey: false,
      shiftKey: false,
      metaKey: false
    } as unknown as KeyboardEvent;
    expect(normalizeKeyboardEvent(modifierOnly)).toBeNull();
  });
});
