import { MODIFIER_ORDER, type Modifier, type NormalizedCombo } from './types';

const MODIFIER_ALIASES: Record<string, Modifier> = {
  ctrl: 'Ctrl',
  control: 'Ctrl',
  ctl: 'Ctrl',
  alt: 'Alt',
 option: 'Alt',
 opt: 'Alt',
 shift: 'Shift',
 meta: 'Meta',
 cmd: 'Meta',
 command: 'Meta',
  '⌘': 'Meta',
 win: 'Meta',
 windows: 'Meta',
 super: 'Meta',
 os: 'Meta'
};

const SPECIAL_KEY_ALIASES: Record<string, string> = {
  ' ': 'Space',
  space: 'Space',
  spacebar: 'Space',
 esc: 'Escape',
 escape: 'Escape',
 enter: 'Enter',
 return: 'Enter',
 tab: 'Tab',
 backspace: 'Backspace',
 delete: 'Delete',
 del: 'Delete',
 insert: 'Insert',
 ins: 'Insert',
 home: 'Home',
 end: 'End',
 pageup: 'PageUp',
 pagedown: 'PageDown',
 arrowup: 'ArrowUp',
 up: 'ArrowUp',
 arrowdown: 'ArrowDown',
 down: 'ArrowDown',
 arrowleft: 'ArrowLeft',
 left: 'ArrowLeft',
 arrowright: 'ArrowRight',
 right: 'ArrowRight',
 capslock: 'CapsLock',
 plus: '+',
 add: '+',
 minus: '-',
 hyphen: '-',
 equal: '=',
 equals: '=',
 slash: '/',
 divide: '/',
 comma: ',',
 period: '.',
 dot: '.',
 semicolon: ';',
 quote: "'",
 backquote: '`',
 grave: '`',
 bracketleft: '[',
 bracketright: ']',
 backslash: '\\'
};

const MODIFIER_CODES = new Set([
  'ControlLeft',
  'ControlRight',
  'AltLeft',
  'AltRight',
  'ShiftLeft',
  'ShiftRight',
  'MetaLeft',
  'MetaRight',
  'OSLeft',
  'OSRight'
]);

const CODE_KEY_MAP: Record<string, string> = {
  Space: 'Space',
  Enter: 'Enter',
  NumpadEnter: 'Enter',
  Escape: 'Escape',
  Tab: 'Tab',
  Backspace: 'Backspace',
  Delete: 'Delete',
  Insert: 'Insert',
  Home: 'Home',
  End: 'End',
  PageUp: 'PageUp',
  PageDown: 'PageDown',
  ArrowUp: 'ArrowUp',
  ArrowDown: 'ArrowDown',
  ArrowLeft: 'ArrowLeft',
  ArrowRight: 'ArrowRight',
  CapsLock: 'CapsLock',
  Minus: '-',
  Equal: '=',
  Slash: '/',
  Comma: ',',
  Period: '.',
  Semicolon: ';',
  Quote: "'",
  Backquote: '`',
  BracketLeft: '[',
  BracketRight: ']',
  Backslash: '\\',
  NumpadAdd: '+',
  NumpadSubtract: '-',
  NumpadMultiply: '*',
  NumpadDivide: '/'
};

export function matchModifierToken(token: string): Modifier | null {
  return MODIFIER_ALIASES[token.trim().toLowerCase()] ?? null;
}

export function normalizeKeyToken(rawToken: string): string {
  const token = rawToken.trim();
  if (!token) {
    throw new Error('主键不能为空');
  }

  const lower = token.toLowerCase();
  if (SPECIAL_KEY_ALIASES[lower]) {
    return SPECIAL_KEY_ALIASES[lower];
  }
  if (/^[a-z]$/i.test(token)) {
    return token.toUpperCase();
  }
  if (/^[0-9]$/.test(token)) {
    return token;
  }
  if (/^F(?:[1-9]|1[0-2])$/i.test(token)) {
    return token.toUpperCase();
  }
  if (token.length === 1) {
    return token;
  }
  return token;
}

const KNOWN_NAMED_KEYS = new Set([
  'Space',
  'Escape',
  'Enter',
  'Tab',
  'Backspace',
  'Delete',
  'Insert',
  'Home',
  'End',
  'PageUp',
  'PageDown',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'CapsLock'
]);

function assertValidMainKey(key: string): void {
  if (key.length === 1 || /^F(?:[1-9]|1[0-2])$/.test(key) || KNOWN_NAMED_KEYS.has(key)) {
    return;
  }
  throw new Error(`无法识别的按键：${key}`);
}

export function parseCombo(input: string): NormalizedCombo {
  if (typeof input !== 'string' || !input.trim()) {
    throw new Error('组合键不能为空');
  }

  const tokens = input.split('+').map((token) => token.trim()).filter(Boolean);
  const modifiers = new Set<Modifier>();
  let mainKey: string | null = null;

  for (const token of tokens) {
    const modifier = matchModifierToken(token);
    if (modifier) {
      modifiers.add(modifier);
      continue;
    }
    if (mainKey !== null) {
      throw new Error('一个组合键只能包含一个主键');
    }
    mainKey = normalizeKeyToken(token);
    assertValidMainKey(mainKey);
  }

  if (!mainKey) {
    throw new Error('请至少录入一个非修饰键');
  }

  const orderedModifiers = MODIFIER_ORDER.filter((modifier) => modifiers.has(modifier));
  return {
    canonical: [...orderedModifiers, mainKey].join('+'),
    modifiers: orderedModifiers,
    key: mainKey
  };
}

export function normalizeCombo(input: string): string {
  return parseCombo(input).canonical;
}

export function normalizeKeyboardEvent(event: KeyboardEvent): NormalizedCombo | null {
  if (MODIFIER_CODES.has(event.code)) {
    return null;
  }
  if (!event.code && (!event.key || event.key === 'Unidentified' || event.key === 'Dead')) {
    return null;
  }

  const modifiers: Modifier[] = [];
  if (event.ctrlKey) modifiers.push('Ctrl');
  if (event.altKey) modifiers.push('Alt');
  if (event.shiftKey) modifiers.push('Shift');
  if (event.metaKey) modifiers.push('Meta');

  let mainKey: string;
  if (event.code.startsWith('Key') && event.code.length === 4) {
    mainKey = event.code.slice(3).toUpperCase();
  } else if (event.code.startsWith('Digit') && event.code.length === 6) {
    mainKey = event.code.slice(5);
  } else if (CODE_KEY_MAP[event.code]) {
    mainKey = CODE_KEY_MAP[event.code];
  } else {
    mainKey = normalizeKeyToken(event.key);
  }

  return {
    canonical: [...modifiers, mainKey].join('+'),
    modifiers,
    key: mainKey
  };
}

export function comboToTokens(combo: string): string[] {
  return parseCombo(combo).canonical.split('+');
}

export function describeCombo(combo: string): string {
  return parseCombo(combo).canonical;
}
