import type { MutableRefObject } from 'react';
import type { FieldSide } from './types';

/** 锚点元素注册表：key = `${side}:${fieldId}`，值为连线锚点 DOM */
export type AnchorRegistry = MutableRefObject<Map<string, HTMLElement>>;

export function anchorKey(side: FieldSide, fieldId: string): string {
  return `${side}:${fieldId}`;
}

export function parseAnchorKey(key: string): { side: FieldSide; fieldId: string } {
  const [side, ...rest] = key.split(':');
  return { side: side === 'target' ? 'target' : 'source', fieldId: rest.join(':') };
}
