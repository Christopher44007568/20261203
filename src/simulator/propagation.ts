import { parseCombo } from '../keybinding/normalization';

export type PropagationPhase = 'capture' | 'target' | 'bubble';

export interface PropagationStep {
  order: number;
  nodeLabel: string;
  phase: PropagationPhase;
  eventPhase: number;
}

export interface DispatchReport {
  id: number;
  at: number;
  combo: string;
  targetLabel: string;
  isTrusted: boolean;
  defaultPrevented: boolean;
  propagationStopped: boolean;
  steps: PropagationStep[];
  expectedPath: string[];
}

let reportId = 1;

export function describeEventNode(node: EventTarget | null): string {
  if (node === null || node === undefined) {
    return 'null';
  }
  if (node === window) {
    return 'window';
  }
  if (node === document) {
    return 'document';
  }
  if (node instanceof Element) {
    const tag = node.tagName.toLowerCase();
    const id = node.id ? `#${node.id}` : '';
    const label = node.getAttribute('data-node-label');
    const className = typeof node.className === 'string' && node.className.trim()
      ? `.${node.className.trim().split(/\s+/).slice(0, 2).join('.')}`
      : '';
    return [label ?? '', `${tag}${id}${className}`].filter(Boolean).join(' ');
  }
  return Object.prototype.toString.call(node);
}

export function getDomPropagationPath(target: EventTarget): EventTarget[] {
  if (target === window) {
    return [window];
  }
  if (target === document) {
    return [document, window];
  }
  if (target instanceof Element) {
    const path: EventTarget[] = [];
    let current: Element | null = target;
    while (current) {
      path.push(current);
      current = current.parentElement;
    }
    path.push(document, window);
    return path;
  }
  return [target];
}

const CODE_BY_KEY: Record<string, string> = {
  Space: 'Space',
  Enter: 'Enter',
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
  '-': 'Minus',
  '=': 'Equal',
  '/': 'Slash',
  ',': 'Comma',
  '.': 'Period',
  ';': 'Semicolon',
  "'": 'Quote',
  '`': 'Backquote',
  '[': 'BracketLeft',
  ']': 'BracketRight',
  '\\': 'Backslash',
  '+': 'NumpadAdd',
  '*': 'NumpadMultiply'
};

const SHIFTED_SYMBOLS: Record<string, string> = {
  '1': '!',
  '2': '@',
  '3': '#',
  '4': '$',
  '5': '%',
  '6': '^',
  '7': '&',
  '8': '*',
  '9': '(',
  '0': ')',
  '-': '_',
  '=': '+',
  '/': '?',
  ',': '<',
  '.': '>',
  ';': ':',
  "'": '"',
  '`': '~',
  '[': '{',
  ']': '}',
  '\\': '|'
};

export function comboToKeyboardInit(combo: string): KeyboardEventInit & { key: string; code: string } {
  const parsed = parseCombo(combo);
  const mainKey = parsed.key;
  const withShift = parsed.modifiers.includes('Shift');

  let code = CODE_BY_KEY[mainKey];
  if (!code) {
    if (/^[A-Z]$/.test(mainKey)) {
      code = `Key${mainKey}`;
    } else if (/^[0-9]$/.test(mainKey)) {
      code = `Digit${mainKey}`;
    } else if (/^F(?:[1-9]|1[0-2])$/.test(mainKey)) {
      code = mainKey;
    } else {
      code = mainKey;
    }
  }

  let key = mainKey;
  if (mainKey === 'Space') {
    key = ' ';
  } else if (/^[A-Z]$/.test(mainKey)) {
    key = withShift ? mainKey : mainKey.toLowerCase();
  } else if (withShift && SHIFTED_SYMBOLS[mainKey]) {
    key = SHIFTED_SYMBOLS[mainKey];
  }

  return {
    key,
    code,
    bubbles: true,
    cancelable: true,
    composed: true,
    ctrlKey: parsed.modifiers.includes('Ctrl'),
    altKey: parsed.modifiers.includes('Alt'),
    shiftKey: withShift,
    metaKey: parsed.modifiers.includes('Meta')
  };
}

export function dispatchTracedKeyCombo(target: EventTarget, combo: string): DispatchReport {
  const init = comboToKeyboardInit(combo);
  const event = new KeyboardEvent('keydown', init);
  const path = getDomPropagationPath(target);
  const steps: PropagationStep[] = [];
  const removals: Array<() => void> = [];

  path.forEach((node) => {
    if (node === target) {
      const listener = (currentEvent: Event): void => {
        if (currentEvent !== event) {
          return;
        }
        steps.push({
          order: steps.length + 1,
          nodeLabel: describeEventNode(node),
          phase: 'target',
          eventPhase: currentEvent.eventPhase
        });
      };
      node.addEventListener('keydown', listener);
      removals.push(() => node.removeEventListener('keydown', listener));
      return;
    }

    const captureListener = (currentEvent: Event): void => {
      if (currentEvent !== event) {
        return;
      }
      steps.push({
        order: steps.length + 1,
        nodeLabel: describeEventNode(node),
        phase: 'capture',
        eventPhase: currentEvent.eventPhase
      });
    };
    const bubbleListener = (currentEvent: Event): void => {
      if (currentEvent !== event) {
        return;
      }
      steps.push({
        order: steps.length + 1,
        nodeLabel: describeEventNode(node),
        phase: 'bubble',
        eventPhase: currentEvent.eventPhase
      });
    };
    node.addEventListener('keydown', captureListener, true);
    node.addEventListener('keydown', bubbleListener, false);
    removals.push(() => node.removeEventListener('keydown', captureListener, true));
    removals.push(() => node.removeEventListener('keydown', bubbleListener, false));
  });

  try {
    target.dispatchEvent(event);
  } finally {
    removals.forEach((remove) => remove());
  }

  return {
    id: reportId++,
    at: Date.now(),
    combo: parseCombo(combo).canonical,
    targetLabel: describeEventNode(target),
    isTrusted: event.isTrusted,
    defaultPrevented: event.defaultPrevented,
    propagationStopped: event.cancelBubble,
    steps,
    expectedPath: path.map(describeEventNode)
  };
}
