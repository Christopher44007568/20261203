import { createClipboardContent } from './content';
import { formatClipboardContent } from './format';
import type {
  AdapterOptions,
  ClipboardCapabilities,
  ClipboardContent,
  ClipboardPayload,
  ClipboardReadOptions,
  FormattedPaste,
  PasteOutcome,
  PasteTarget,
} from './types';

export interface ClipboardReadResult {
  content: ClipboardContent;
  degraded: boolean;
  message: string;
}

export interface ClipboardWriteResult {
  ok: boolean;
  method: 'clipboard-api' | 'exec-command' | 'none';
  degraded: boolean;
  message: string;
}

export class ClipboardAdapter {
  private readonly documentRef: Document;
  private readonly navigatorRef: Navigator | undefined;
  private readonly permissionGranted?: () => boolean;
  private readonly createImageUrl?: (blob: Blob) => string;

  constructor(options: AdapterOptions = {}) {
    this.documentRef = options.document ?? document;
    this.navigatorRef =
      options.navigator ??
      (typeof navigator === 'undefined' ? undefined : navigator);
    this.permissionGranted = options.permissionGranted;
    this.createImageUrl = options.createImageUrl;
  }

  async getCapabilities(): Promise<ClipboardCapabilities> {
    const clipboard = this.navigatorRef?.clipboard;
    const readAvailable =
      typeof clipboard?.read === 'function' ||
      typeof clipboard?.readText === 'function';
    const writeAvailable =
      typeof clipboard?.write === 'function' ||
      typeof clipboard?.writeText === 'function';
    const imageRead =
      typeof clipboard?.read === 'function' &&
      typeof globalThis.ClipboardItem !== 'undefined';

    if (this.permissionGranted && !this.permissionGranted()) {
      return {
        supported: readAvailable || writeAvailable,
        read: false,
        write: writeAvailable,
        imageRead: false,
        permission: 'denied',
        reason: '读取权限已被撤销；Ctrl/⌘+V 仍可使用纯文本降级。',
      };
    }

    let permission: ClipboardCapabilities['permission'] = readAvailable
      ? 'prompt'
      : 'unavailable';
    let reason = readAvailable
      ? undefined
      : '当前环境没有可用的 Clipboard API。';

    const permissions = this.navigatorRef?.permissions;
    if (permissions && typeof permissions.query === 'function') {
      try {
        const status = await permissions.query({
          name: 'clipboard-read',
        } as unknown as PermissionDescriptor);
        permission = status.state;
        reason =
          status.state === 'denied'
            ? '浏览器已拒绝剪贴板读取；粘贴事件仍可提供纯文本。'
            : undefined;
      } catch {
        if (readAvailable) {
          permission = 'prompt';
        }
      }
    }

    return {
      supported: readAvailable || writeAvailable,
      read: readAvailable && permission !== 'denied',
      write: writeAvailable,
      imageRead: imageRead && permission !== 'denied',
      permission,
      reason,
    };
  }

  readFromEvent(event: Pick<ClipboardEvent, 'clipboardData'>): ClipboardContent {
    const data = event.clipboardData;
    if (!data) {
      return emptyContent('empty');
    }

    const text = data.getData('text/plain');
    const html = data.getData('text/html');
    const imageFiles = Array.from(data.files ?? []).filter((file) =>
      file.type.startsWith('image/'),
    );

    if (!text && !html && imageFiles.length === 0) {
      return emptyContent('empty');
    }

    return createClipboardContent(
      {
        text,
        html,
        imageFiles,
        source: 'paste-event',
        createImageUrl: this.createImageUrl,
      },
      this.documentRef,
    );
  }

  async read(options: ClipboardReadOptions = {}): Promise<ClipboardReadResult> {
    const allowed =
      options.permissionGranted !== false &&
      (!this.permissionGranted || this.permissionGranted());

    if (!allowed) {
      return {
        content: emptyContent('empty'),
        degraded: true,
        message:
          '读取权限不可用。请在目标编辑区内直接按 Ctrl/⌘+V，粘贴事件无需读取权限。',
      };
    }

    const clipboard = this.navigatorRef?.clipboard;
    if (!clipboard) {
      return {
        content: emptyContent('empty'),
        degraded: true,
        message:
          '此环境不支持 Clipboard API。请在目标编辑区内按 Ctrl/⌘+V 使用浏览器粘贴事件。',
      };
    }

    try {
      if (typeof clipboard.read === 'function') {
        const items = await clipboard.read();
        const content = await this.readItems(items);
        if (content.html || content.rawText || content.images.length > 0) {
          return {
            content,
            degraded: false,
            message: '已通过 Clipboard API 安全读取。',
          };
        }
      }
    } catch (error) {
      if (!isPermissionError(error)) {
        return failureReadResult(error);
      }
    }

    try {
      if (typeof clipboard.readText === 'function') {
        const text = await clipboard.readText();
        if (text) {
          return {
            content: createClipboardContent(
              { text, source: 'text-fallback' },
              this.documentRef,
            ),
            degraded: true,
            message: '完整剪贴板读取不可用，已降级为纯文本读取。',
          };
        }
      }
    } catch (error) {
      return {
        content: emptyContent('empty'),
        degraded: true,
        message: isPermissionError(error)
          ? '读取权限被拒绝。请直接在编辑区内按 Ctrl/⌘+V；粘贴事件仍可提供纯文本。'
          : `无法读取剪贴板：${errorMessage(error)}`,
      };
    }

    return {
      content: emptyContent('empty'),
      degraded: true,
      message: '剪贴板中没有可粘贴的文本或图片。',
    };
  }

  async paste(
    event: ClipboardEvent | undefined,
    target: PasteTarget,
  ): Promise<PasteOutcome> {
    if (event) {
      event.preventDefault();
    }

    const eventContent = event ? this.readFromEvent(event) : undefined;
    const hasEventContent =
      Boolean(eventContent?.html || eventContent?.rawText) ||
      Boolean(eventContent?.images.length);

    let content: ClipboardContent;
    let degraded = false;
    let message =
      '已通过浏览器粘贴事件读取，未触发剪贴板读取权限。';

    if (hasEventContent && eventContent) {
      content = eventContent;
    } else {
      const readResult = await this.read();
      content = readResult.content;
      degraded = readResult.degraded;
      message = readResult.message;
    }

    const formatted = this.format(content, target.surface);
    if (!formatted.html && !formatted.text) {
      return {
        formatted,
        source: content.source,
        degraded,
        message,
      };
    }

    insertPaste(target, formatted);
    return {
      formatted,
      source: content.source,
      degraded,
      message,
    };
  }

  async pasteFromClipboard(target: PasteTarget): Promise<PasteOutcome> {
    const result = await this.read();
    const formatted = this.format(result.content, target.surface);
    if (formatted.html || formatted.text) {
      insertPaste(target, formatted);
    }

    return {
      formatted,
      source: result.content.source,
      degraded: result.degraded,
      message: result.message,
    };
  }

  format(content: ClipboardContent, surface: PasteTarget['surface']): FormattedPaste {
    return formatClipboardContent(content, surface, this.documentRef);
  }

  async write(payload: ClipboardPayload): Promise<ClipboardWriteResult> {
    const content = createClipboardContent(
      { text: payload.text, html: payload.html, source: 'text-fallback' },
      this.documentRef,
    );
    const safeText = content.text || content.rawText;
    const safeHtml = content.html;
    const clipboard = this.navigatorRef?.clipboard;

    if (clipboard && typeof clipboard.write === 'function') {
      try {
        const data: Record<string, Blob> = {
          'text/plain': new Blob([safeText], { type: 'text/plain' }),
        };
        if (safeHtml) {
          data['text/html'] = new Blob([safeHtml], { type: 'text/html' });
        }
        await clipboard.write([new ClipboardItem(data)]);
        return {
          ok: true,
          method: 'clipboard-api',
          degraded: false,
          message: '已写入净化后的纯文本与 HTML。',
        };
      } catch {
        // Browsers can block writes without a transient user gesture.
      }
    }

    const copied = this.copyWithFallback(safeText);
    return copied
      ? {
          ok: true,
          method: 'exec-command',
          degraded: true,
          message: 'Clipboard API 不可用，已安全降级为纯文本复制。',
        }
      : {
          ok: false,
          method: 'none',
          degraded: true,
          message: '复制失败，请检查浏览器剪贴板权限。',
        };
  }

  async copyFromElement(target: PasteTarget): Promise<ClipboardWriteResult> {
    if (target.surface === 'code') {
      const value = getTextControlValue(target.element);
      return this.write({ text: value ?? target.element.textContent ?? '' });
    }

    return this.write({
      text: target.element.innerText || target.element.textContent || '',
      html: target.element.innerHTML,
    });
  }

  private async readItems(items: ClipboardItem[]): Promise<ClipboardContent> {
    let text = '';
    let html = '';
    const imageFiles: File[] = [];

    for (const item of items) {
      if (item.types.includes('text/plain')) {
        text = await (await item.getType('text/plain')).text();
      }
      if (item.types.includes('text/html')) {
        html = await (await item.getType('text/html')).text();
      }
      for (const type of item.types.filter((value) => value.startsWith('image/'))) {
        const blob = await item.getType(type);
        const extension = type.split('/')[1]?.replace('jpeg', 'jpg') || 'png';
        imageFiles.push(
          new File([blob], `clipboard-image.${extension}`, { type }),
        );
      }
    }

    return createClipboardContent(
      {
        text,
        html,
        imageFiles,
        source: 'clipboard-api',
        createImageUrl: this.createImageUrl,
      },
      this.documentRef,
    );
  }

  private copyWithFallback(text: string): boolean {
    const body = this.documentRef.body;
    if (!body || typeof this.documentRef.execCommand !== 'function') {
      return false;
    }

    const textarea = this.documentRef.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    textarea.style.pointerEvents = 'none';
    body.append(textarea);
    textarea.select();

    try {
      return this.documentRef.execCommand('copy');
    } finally {
      textarea.remove();
    }
  }
}

export function insertPaste(target: PasteTarget, formatted: FormattedPaste): void {
  if (target.surface === 'rich-text') {
    insertRichText(target.element, formatted.html ?? '');
  } else {
    insertCodeText(target.element, formatted.text);
  }
}

function insertRichText(element: HTMLElement, html: string): void {
  if (!html) {
    return;
  }

  const ownerDocument = element.ownerDocument;
  const template = ownerDocument.createElement('template');
  template.innerHTML = html;
  const selection = ownerDocument.getSelection();
  let range: Range | null = null;

  if (
    selection &&
    selection.rangeCount > 0 &&
    element.contains(selection.getRangeAt(0).startContainer) &&
    element.contains(selection.getRangeAt(0).endContainer)
  ) {
    range = selection.getRangeAt(0);
  } else {
    range = ownerDocument.createRange();
    range.selectNodeContents(element);
    range.collapse(false);
  }

  range.deleteContents();
  const fragment = template.content;
  const lastNode = fragment.lastChild;
  range.insertNode(fragment);

  if (selection && lastNode) {
    const caret = ownerDocument.createRange();
    caret.setStartAfter(lastNode);
    caret.collapse(true);
    selection.removeAllRanges();
    selection.addRange(caret);
  }

  element.dispatchEvent(
    new InputEvent('input', {
      bubbles: true,
      inputType: 'insertFromPaste',
      data: null,
    }),
  );
}

function insertCodeText(element: HTMLElement, text: string): void {
  if (!text) {
    return;
  }

  const control = element as HTMLTextAreaElement | HTMLInputElement;
  if (typeof control.setRangeText === 'function') {
    const start = control.selectionStart ?? control.value.length;
    const end = control.selectionEnd ?? start;
    const multiline = text.includes('\n');
    const needsLeadingBreak =
      multiline && start > 0 && control.value[start - 1] !== '\n';
    const needsTrailingBreak =
      multiline && end < control.value.length && control.value[end] !== '\n';
    const insertedText = `${needsLeadingBreak ? '\n' : ''}${text}${
      needsTrailingBreak ? '\n' : ''
    }`;
    control.setRangeText(insertedText, start, end, 'end');
    control.dispatchEvent(
      new InputEvent('input', {
        bubbles: true,
        inputType: 'insertFromPaste',
        data: text,
      }),
    );
    return;
  }

  const ownerDocument = element.ownerDocument;
  const selection = ownerDocument.getSelection();
  if (selection && selection.rangeCount > 0) {
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(ownerDocument.createTextNode(text));
    range.collapse(false);
  } else {
    element.append(ownerDocument.createTextNode(text));
  }
}

function getTextControlValue(element: HTMLElement): string | undefined {
  if (
    element instanceof HTMLTextAreaElement ||
    element instanceof HTMLInputElement
  ) {
    return element.value;
  }
  return undefined;
}

function emptyContent(source: ClipboardContent['source']): ClipboardContent {
  return {
    rawText: '',
    html: '',
    text: '',
    images: [],
    source,
    removed: [],
    warnings: [],
  };
}

function isPermissionError(error: unknown): boolean {
  const name =
    typeof error === 'object' && error !== null && 'name' in error
      ? String((error as { name: unknown }).name)
      : '';
  return ['NotAllowedError', 'SecurityError'].includes(name);
}

function failureReadResult(error: unknown): ClipboardReadResult {
  return {
    content: emptyContent('empty'),
    degraded: true,
    message: `读取剪贴板失败：${errorMessage(error)}`,
  };
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
