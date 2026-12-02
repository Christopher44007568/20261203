import { sanitizeClipboardHtml, safeUrl } from './sanitize';
import { parseTextTable } from './table';
import type {
  ClipboardContent,
  ClipboardSource,
  ImageReference,
} from './types';

export interface RawClipboardContent {
  text?: string;
  html?: string;
  source?: ClipboardSource;
  imageFiles?: File[];
  createImageUrl?: (blob: Blob) => string;
}

export function createClipboardContent(
  raw: RawClipboardContent,
  documentRef: Document = document,
): ClipboardContent {
  const rawText = normalizeRawText(raw.text ?? '');
  const source = raw.source ?? 'paste-event';
  const sanitized = raw.html
    ? sanitizeClipboardHtml(raw.html, documentRef)
    : undefined;
  const html = sanitized?.html ?? '';
  const warnings: string[] = [];

  if (raw.html && !html && rawText) {
    warnings.push('HTML 内容不含可安全粘贴的结构，已回退到纯文本。');
  }

  const markdownImages = extractMarkdownImages(rawText);
  const fileImages = (raw.imageFiles ?? [])
    .filter((file) => file.type.startsWith('image/'))
    .map((file) => ({
      src: (raw.createImageUrl ?? ((blob: Blob) => URL.createObjectURL(blob)))(
        file,
      ),
      alt: file.name || '剪贴板图片',
    }));
  const images = dedupeImages([
    ...(sanitized?.images ?? []),
    ...markdownImages,
    ...fileImages,
  ]);
  const table = sanitized?.table ?? (html ? undefined : parseTextTable(rawText));
  const text = sanitized ? sanitized.text || rawText : rawText;

  if (sanitized && sanitized.removed.length > 0) {
    warnings.push(
      `已移除不安全内容：${[...new Set(sanitized.removed)].join('、')}。`,
    );
  }

  return {
    rawText,
    html,
    text,
    table,
    images,
    source,
    removed: sanitized?.removed ?? [],
    warnings,
  };
}

function extractMarkdownImages(text: string): ImageReference[] {
  const images: ImageReference[] = [];
  const pattern =
    /!\[([^\]]*)\]\(\s*(<[^>]+>|[^\s)]+)(?:\s+["']([^"']*)["'])?\s*\)/g;

  for (const match of text.matchAll(pattern)) {
    const src = safeUrl(match[2].replace(/^<|>$/g, ''), true);
    if (src) {
      images.push({
        src,
        alt: match[1].trim(),
        title: match[3]?.trim() || undefined,
      });
    }
  }

  return images;
}

function dedupeImages(images: ImageReference[]): ImageReference[] {
  const seen = new Set<string>();
  return images.filter((image) => {
    if (!image.src || seen.has(image.src)) {
      return false;
    }
    seen.add(image.src);
    return true;
  });
}

function normalizeRawText(value: string): string {
  return value
    .replace(/\u0000/g, '')
    .replace(/\r\n?/g, '\n')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{4,}/g, '\n\n\n')
    .trimEnd();
}
