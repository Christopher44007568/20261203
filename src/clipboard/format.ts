import { escapeHtml, tableFromElement, tableToHtml, tableToMarkdown } from './table';
import type {
  ClipboardContent,
  EditorSurface,
  FormattedPaste,
  ImageReference,
} from './types';

export function formatClipboardContent(
  content: ClipboardContent,
  surface: EditorSurface,
  documentRef: Document = document,
): FormattedPaste {
  return surface === 'rich-text'
    ? formatRichText(content)
    : formatCode(content, documentRef);
}

function formatRichText(content: ClipboardContent): FormattedPaste {
  let html = '';

  if (content.html) {
    html = content.html;
  } else if (content.table) {
    html = tableToHtml(content.table);
  } else if (content.text) {
    const textWithoutImageRefs = content.images.reduce(
      (text, image) => removeMarkdownImage(text, image.src),
      content.text,
    );
    html = textToHtml(textWithoutImageRefs);
  }

  const missingImages = content.images.filter(
    (image) =>
      !html.includes(image.src) && !html.includes(escapeHtml(image.src)),
  );
  if (missingImages.length > 0) {
    html += imagesToFigures(missingImages);
  }

  const parts = [
    content.table ? `表格 ${content.table.rows.length + (content.table.hasHeader ? 1 : 0)} 行` : '',
    content.images.length ? `图片 ${content.images.length} 个` : '',
  ].filter(Boolean);

  return {
    surface: 'rich-text',
    html,
    text: content.text,
    summary: parts.length ? `富文本 · ${parts.join(' · ')}` : '富文本',
  };
}

function formatCode(
  content: ClipboardContent,
  documentRef: Document,
): FormattedPaste {
  let text = content.html
    ? htmlToMarkdown(content.html, documentRef)
    : content.table
      ? tableToMarkdown(content.table)
      : content.text;

  const missingImages = content.images.filter((image) => !text.includes(image.src));
  if (missingImages.length > 0) {
    text = [text.trimEnd(), ...missingImages.map(imageToMarkdown)]
      .filter(Boolean)
      .join('\n\n');
  }

  return {
    surface: 'code',
    text: normalizeCodeText(text),
    summary: content.table
      ? '代码 · Markdown 表格'
      : content.images.length
        ? '代码 · Markdown 图片引用'
        : '代码 · 纯文本',
  };
}

export function htmlToMarkdown(
  html: string,
  documentRef: Document = document,
): string {
  const template = documentRef.createElement('template');
  template.innerHTML = html;
  return normalizeMarkdown(serializeChildren(template.content));
}

function serializeChildren(parent: Node): string {
  return Array.from(parent.childNodes).map(serializeNode).join('');
}

function serializeNode(node: Node): string {
  if (node.nodeType === Node.TEXT_NODE) {
    return (node.textContent ?? '').replace(/\u00a0/g, ' ');
  }

  if (node.nodeType !== Node.ELEMENT_NODE) {
    return '';
  }

  const element = node as HTMLElement;
  const tag = element.localName.toLowerCase();
  const inner = () => serializeChildren(element);

  if (/^h[1-6]$/.test(tag)) {
    return `${'#'.repeat(Number(tag[1]))} ${inner().trim()}\n\n`;
  }

  switch (tag) {
    case 'br':
      return '\n';
    case 'p':
    case 'div':
    case 'figure':
    case 'figcaption':
    case 'caption':
      return `${inner().trim()}\n\n`;
    case 'blockquote':
      return `${inner()
        .trim()
        .split('\n')
        .map((line) => `> ${line}`)
        .join('\n')}\n\n`;
    case 'strong':
    case 'b':
      return wrapInline('**', inner());
    case 'em':
    case 'i':
      return wrapInline('*', inner());
    case 'del':
    case 's':
      return wrapInline('~~', inner());
    case 'mark':
      return wrapInline('==', inner());
    case 'code':
      return codeSpan(element.textContent ?? '');
    case 'pre':
      return fencedCode(element);
    case 'a': {
      const text = inner().trim();
      const href = element.getAttribute('href');
      return href ? `[${text || href}](${href})` : text;
    }
    case 'img':
      return imageToMarkdown({
        src: element.getAttribute('src') ?? '',
        alt: element.getAttribute('alt') ?? '',
        title: element.getAttribute('title') ?? undefined,
      });
    case 'ul':
      return serializeList(element, false, 0);
    case 'ol':
      return serializeList(element, true, 0);
    case 'table': {
      const table = tableFromElement(element as HTMLTableElement);
      return table ? `${tableToMarkdown(table)}\n\n` : `${inner()}\n\n`;
    }
    case 'hr':
      return '---\n\n';
    case 'li':
      return inner();
    default:
      return inner();
  }
}

function serializeList(
  list: HTMLElement,
  ordered: boolean,
  depth: number,
): string {
  const start = Number.parseInt(list.getAttribute('start') ?? '1', 10);
  const items = Array.from(list.children).filter(
    (child) => child.localName.toLowerCase() === 'li',
  );
  const indent = '  '.repeat(depth);

  const lines = items.map((item, index) => {
    const marker = ordered ? `${start + index}.` : '-';
    const content = serializeChildren(item)
      .trim()
      .split('\n')
      .map((line, lineIndex) =>
        lineIndex === 0 ? `${indent}${marker} ${line}` : `${indent}  ${line}`,
      )
      .join('\n');
    return content;
  });

  return `${lines.join('\n')}\n\n`;
}

function wrapInline(marker: string, value: string): string {
  const content = value.trim();
  return content ? `${marker}${content}${marker}` : '';
}

function codeSpan(value: string): string {
  const longestRun = Math.max(
    0,
    ...Array.from(value.matchAll(/`+/g), (match) => match[0].length),
  );
  const fence = '`'.repeat(longestRun + 1);
  return `${fence}${value}${fence}`;
}

function fencedCode(element: HTMLElement): string {
  const value = element.textContent?.replace(/\n$/, '') ?? '';
  const language =
    element.querySelector('code')?.className.match(/\blanguage-([\w-]+)/)?.[1] ??
    '';
  const fence = value.includes('```') ? '````' : '```';
  return `${fence}${language}\n${value}\n${fence}\n\n`;
}

function imageToMarkdown(image: ImageReference): string {
  const title = image.title ? ` "${image.title.replace(/"/g, '\\"')}"` : '';
  return `![${image.alt.replace(/\]/g, '\\]')}](${image.src}${title})`;
}

function imagesToFigures(images: ImageReference[]): string {
  return images
    .map((image) => {
      const title = image.title
        ? `<figcaption>${escapeHtml(image.title)}</figcaption>`
        : image.alt
          ? `<figcaption>${escapeHtml(image.alt)}</figcaption>`
          : '';
      return `<figure><img src="${escapeHtml(image.src)}" alt="${escapeHtml(
        image.alt,
      )}" loading="lazy" referrerpolicy="no-referrer">${title}</figure>`;
    })
    .join('');
}

function textToHtml(text: string): string {
  return text
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, '<br>')}</p>`)
    .join('');
}

function removeMarkdownImage(text: string, src: string): string {
  const escaped = src.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(`!\\[[^\\]]*\\]\\(\\s*<?${escaped}>?[^)]*\\)`, 'g'), '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeMarkdown(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function normalizeCodeText(value: string): string {
  return value
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trimEnd();
}
