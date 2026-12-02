import { tableFromElement } from './table';
import type { ImageReference, TableData } from './types';

const ALLOWED_TAGS = new Set([
  'a',
  'b',
  'blockquote',
  'br',
  'caption',
  'code',
  'del',
  'div',
  'em',
  'figcaption',
  'figure',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'hr',
  'i',
  'img',
  'li',
  'mark',
  'ol',
  'p',
  'pre',
  's',
  'span',
  'strong',
  'sub',
  'sup',
  'table',
  'tbody',
  'td',
  'tfoot',
  'th',
  'thead',
  'tr',
  'u',
  'ul',
]);

const BLOCKED_TAGS = new Set([
  'applet',
  'audio',
  'base',
  'button',
  'canvas',
  'embed',
  'form',
  'frame',
  'frameset',
  'iframe',
  'input',
  'link',
  'math',
  'meta',
  'noscript',
  'object',
  'script',
  'select',
  'source',
  'style',
  'svg',
  'template',
  'textarea',
  'title',
  'track',
  'video',
]);

const GLOBAL_ATTRIBUTES = new Set(['title']);
const LINK_SCHEMES = new Set(['http:', 'https:', 'mailto:', 'tel:']);
const IMAGE_SCHEMES = new Set(['http:', 'https:', 'blob:']);
const IMAGE_DATA_PATTERN = /^data:image\/(?:png|jpe?g|gif|webp|avif);base64,[a-z0-9+/=\s]+$/i;

const ATTRIBUTES_BY_TAG: Record<string, Set<string>> = {
  a: new Set(['href']),
  img: new Set(['src', 'alt', 'width', 'height', 'loading']),
  ol: new Set(['start']),
  td: new Set(['colspan', 'rowspan']),
  th: new Set(['colspan', 'rowspan', 'scope']),
};

export interface SanitizedHtml {
  html: string;
  text: string;
  images: ImageReference[];
  table?: TableData;
  removed: string[];
}

interface TextPiece {
  text: string;
  block: boolean;
}

const BASE_URL = 'https://clipboard.invalid/';

export function sanitizeClipboardHtml(
  input: string,
  documentRef: Document = document,
): SanitizedHtml {
  const template = documentRef.createElement('template');
  template.innerHTML = input;

  const removed = new Set<string>();
  for (const child of Array.from(template.content.childNodes)) {
    sanitizeNode(child, removed);
  }

  const html = template.innerHTML.trim();
  const holder = documentRef.createElement('div');
  holder.append(template.content.cloneNode(true));
  const images = extractImages(holder);
  const tableElement = holder.querySelector<HTMLTableElement>('table');
  const table = tableElement ? tableFromElement(tableElement) : undefined;

  return {
    html,
    text: htmlToText(html, documentRef),
    images,
    table,
    removed: [...removed],
  };
}

function sanitizeNode(node: Node, removed: Set<string>): void {
  if (node.nodeType === Node.COMMENT_NODE) {
    removed.add('comment');
    node.parentNode?.removeChild(node);
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return;
  }

  const element = node as HTMLElement;
  const tag = element.localName.toLowerCase();

  if (isHidden(element)) {
    removed.add('hidden-content');
    element.remove();
    return;
  }

  if (BLOCKED_TAGS.has(tag)) {
    removed.add(tag);
    element.remove();
    return;
  }

  for (const child of Array.from(element.childNodes)) {
    sanitizeNode(child, removed);
  }

  if (!ALLOWED_TAGS.has(tag)) {
    removed.add(tag);
    element.replaceWith(...Array.from(element.childNodes));
    return;
  }

  sanitizeAttributes(element, tag, removed);
}

function isHidden(element: HTMLElement): boolean {
  const style = element.getAttribute('style')?.replace(/\s+/g, '').toLowerCase();
  const className = element.getAttribute('class')?.toLowerCase() ?? '';
  const hiddenStyle =
    /(?:^|;)(?:display:none|visibility:hidden|font-size:0|opacity:0|height:0|max-height:0|clip:rect\(0(?:,0)*\)|clip-path:inset\(50%\)|transform:scale\(0\)|left:-9999(?:px)?|text-indent:-9999(?:px)?)(?:!important)?(?:;|$)/;

  return (
    element.hasAttribute('hidden') ||
    element.getAttribute('aria-hidden')?.toLowerCase() === 'true' ||
    /(?:^|\s)(?:sr-only|visually-hidden|hidden)(?:\s|$)/.test(className) ||
    Boolean(style && hiddenStyle.test(style))
  );
}

function sanitizeAttributes(
  element: HTMLElement,
  tag: string,
  removed: Set<string>,
): void {
  const allowed = ATTRIBUTES_BY_TAG[tag] ?? new Set<string>();
  let href: string | null = null;
  let src: string | null = null;

  for (const attribute of Array.from(element.attributes)) {
    const name = attribute.name.toLowerCase();
    const value = attribute.value;

    if (name.startsWith('on')) {
      removed.add('event-handler');
      element.removeAttribute(attribute.name);
      continue;
    }

    if (!GLOBAL_ATTRIBUTES.has(name) && !allowed.has(name)) {
      if (name === 'style' || name === 'srcdoc' || name === 'srcset') {
        removed.add('unsafe-attribute');
      }
      element.removeAttribute(attribute.name);
      continue;
    }

    if (name === 'href') {
      href = safeUrl(value, false);
      if (!href) {
        removed.add('unsafe-url');
      }
    } else if (name === 'src') {
      src = safeUrl(value, true);
      if (!src) {
        removed.add('unsafe-url');
      }
    } else if (name === 'colspan' || name === 'rowspan') {
      const span = Number.parseInt(value, 10);
      if (!Number.isFinite(span) || span < 1) {
        element.removeAttribute(attribute.name);
      } else {
        element.setAttribute(attribute.name, String(Math.min(span, 20)));
      }
    } else if (name === 'start') {
      const start = Number.parseInt(value, 10);
      if (!Number.isFinite(start)) {
        element.removeAttribute(attribute.name);
      } else {
        element.setAttribute(name, String(start));
      }
    } else if (name === 'width' || name === 'height') {
      const size = Number.parseInt(value, 10);
      if (!Number.isFinite(size) || size <= 0) {
        element.removeAttribute(attribute.name);
      } else {
        element.setAttribute(name, String(Math.min(size, 4096)));
      }
    } else if (name === 'scope') {
      if (!['row', 'col', 'rowgroup', 'colgroup'].includes(value.toLowerCase())) {
        element.removeAttribute(attribute.name);
      }
    }
  }

  if (tag === 'a') {
    if (href) {
      element.setAttribute('href', href);
      element.setAttribute('rel', 'noopener noreferrer');
    } else {
      element.removeAttribute('href');
    }
  }

  if (tag === 'img') {
    if (src) {
      element.setAttribute('src', src);
      element.setAttribute('loading', 'lazy');
      element.setAttribute('referrerpolicy', 'no-referrer');
    } else {
      element.remove();
    }
  }

  if (element.localName === 'ol' && !element.hasAttribute('start')) {
    element.removeAttribute('start');
  }
}

export function safeUrl(value: string, image: boolean): string | null {
  const trimmed = value.trim();
  if (!trimmed || /[\u0000-\u0008\u000b\u000c\u000e-\u001f]/.test(trimmed)) {
    return null;
  }

  if (image && IMAGE_DATA_PATTERN.test(trimmed.replace(/\s/g, ''))) {
    return trimmed.replace(/\s/g, '');
  }

  const compact = trimmed.replace(/[\u0000-\u0020\u007f]+/g, '');
  const schemeMatch = /^([a-z][a-z0-9+.-]*):/i.exec(compact);
  const schemes = image ? IMAGE_SCHEMES : LINK_SCHEMES;

  if (schemeMatch) {
    const scheme = `${schemeMatch[1].toLowerCase()}:`;
    if (!schemes.has(scheme)) {
      return null;
    }
  } else if (compact.startsWith('//')) {
    return trimmed;
  } else if (
    compact.startsWith('/') ||
    compact.startsWith('./') ||
    compact.startsWith('../') ||
    compact.startsWith('#')
  ) {
    return trimmed;
  }

  try {
    const url = new URL(trimmed, BASE_URL);
    return schemes.has(url.protocol) ? url.href : null;
  } catch {
    return null;
  }
}

function extractImages(holder: HTMLElement): ImageReference[] {
  const seen = new Set<string>();
  const images: ImageReference[] = [];

  for (const image of Array.from(holder.querySelectorAll('img'))) {
    const src = image.getAttribute('src');
    if (!src || seen.has(src)) {
      continue;
    }
    seen.add(src);
    images.push({
      src,
      alt: image.getAttribute('alt')?.trim() ?? '',
      title: image.getAttribute('title')?.trim() || undefined,
    });
  }

  return images;
}

export function htmlToText(html: string, documentRef: Document = document): string {
  const template = documentRef.createElement('template');
  template.innerHTML = html;
  const pieces: TextPiece[] = [];
  collectText(template.content, pieces);
  return normalizeText(
    pieces
      .map((piece) => (piece.block ? `\n${piece.text}\n` : piece.text))
      .join(''),
  );
}

function collectText(node: Node, pieces: TextPiece[]): void {
  if (node.nodeType === Node.TEXT_NODE) {
    pieces.push({ text: node.textContent ?? '', block: false });
    return;
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return;
  }

  const element = node as HTMLElement;
  const tag = element.localName.toLowerCase();

  if (tag === 'br') {
    pieces.push({ text: '\n', block: false });
    return;
  }

  if (tag === 'img') {
    const alt = element.getAttribute('alt')?.trim() ?? '';
    pieces.push({ text: alt ? `[图片：${alt}]` : '[图片]', block: false });
    return;
  }

  if (tag === 'td' || tag === 'th') {
    const cell: TextPiece[] = [];
    for (const child of Array.from(element.childNodes)) {
      collectText(child, cell);
    }
    pieces.push({
      text: cell.map((piece) => piece.text).join('').trim(),
      block: false,
    });
    pieces.push({ text: '\t', block: false });
    return;
  }

  if (tag === 'tr') {
    for (const child of Array.from(element.childNodes)) {
      collectText(child, pieces);
    }
    pieces.push({ text: '\n', block: false });
    return;
  }

  const blockTags = new Set([
    'blockquote',
    'div',
    'figcaption',
    'figure',
    'h1',
    'h2',
    'h3',
    'h4',
    'h5',
    'h6',
    'li',
    'p',
    'pre',
    'table',
  ]);
  const isBlock = blockTags.has(tag);
  const inner: TextPiece[] = [];

  for (const child of Array.from(element.childNodes)) {
    collectText(child, inner);
  }

  const text = inner.map((piece) => piece.text).join('');
  if (isBlock) {
    pieces.push({ text: text.trim(), block: true });
  } else {
    pieces.push(...inner);
  }
}

function normalizeText(value: string): string {
  return value
    .replace(/\u00a0/g, ' ')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n[ \t]+/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}
