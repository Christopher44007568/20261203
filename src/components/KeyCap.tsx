import { Fragment } from 'react';
import { comboToTokens } from '../keybinding/normalization';

const MODIFIER_DISPLAY: Record<string, string> = {
  Ctrl: 'Ctrl',
  Alt: 'Alt',
  Shift: 'Shift',
  Meta: '⌘'
};

interface KeyCapProps {
  combo: string;
  size?: 'sm' | 'md';
  withPlus?: boolean;
}

export function KeyCap({ combo, size = 'md', withPlus = true }: KeyCapProps) {
  const tokens = comboToTokens(combo);
  return (
    <span className={`keycap-group keycap-group-${size}`} aria-label={combo} title={combo}>
      {tokens.map((token, index) => {
        const isModifier = token in MODIFIER_DISPLAY;
        return (
          <Fragment key={`${token}-${index}`}>
            {index > 0 && withPlus && <span className="keycap-separator" aria-hidden="true">+</span>}
            <kbd className={isModifier ? 'keycap keycap-modifier' : 'keycap keycap-main'}>
              {MODIFIER_DISPLAY[token] ?? token}
            </kbd>
          </Fragment>
        );
      })}
    </span>
  );
}
