import { afterEach, describe, expect, it, vi } from 'vitest';
import { ClipboardAdapter } from './adapter';
import { createClipboardContent } from './content';
import { formatClipboardContent } from './format';
import { sanitizeClipboardHtml } from './sanitize';
import type { ClipboardContent } from './types';

class MockClipboardItem {
  constructor(readonly data: Record<string, Blob>) {}

  get types(): string[] {
    return Object.keys(this.data);
  }

  async getType(type: string): Promise<Blob> {
    return this.data[type];
  }
}

function fakePasteEvent(text: string, html = '') {
  return {
    clipboardData: {
      files: [],
      getData: (type: string) => {
        if (type === 'text/plain') return text;
        if (type === 'text/html') return html;
        return '';
      },
    },
    preventDefault: vi.fn(),
  } as unknown as ClipboardEvent;
}

function makeContent(html: string, text = ''): ClipboardContent {
  return createClipboardContent({ html, text, source: 'paste-event' });
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ''));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('sanitization', () => {
  it('strips active, hidden and unsafe markup while preserving safe structure', () => {
    const result = sanitizeClipboardHtml(`
      <h2>Release</h2>
      <p onclick="steal()">Visible <strong>copy</strong></p>
      <a href="javascript:alert(1)">bad link</a>
      <a href="https://example.com" target="_blank">good link</a>
      <table><tr><th>Name</th><th>State</th></tr><tr><td>A</td><td>Ready</td></tr></table>
      <img src="/cover.png" alt="Cover" onerror="steal()">
      <script>window.pwned = true</script>
      <style>.secret { display: none }</style>
      <div style="display:none">hidden duplicate</div>
      <div style="position:absolute;clip:rect(0,0,0,0)">clipped duplicate</div>
      <div style="transform: scale(0)">scaled duplicate</div>
    `);

    expect(result.html).toContain('<h2>Release</h2>');
    expect(result.html).toContain('<strong>copy</strong>');
    expect(result.html).toContain('https://example.com');
    expect(result.html).toContain('<table>');
    expect(result.html).toContain('src="/cover.png"');
    expect(result.html).not.toContain('<script');
    expect(result.html).not.toContain('onclick');
    expect(result.html).not.toContain('onerror');
    expect(result.html).not.toContain('javascript:');
    expect(result.html).not.toContain('hidden duplicate');
    expect(result.html).not.toContain('clipped duplicate');
    expect(result.html).not.toContain('scaled duplicate');
    expect(result.text).not.toContain('window.pwned');
    expect(result.table?.rows).toEqual([['A', 'Ready']]);
    expect(result.images).toHaveLength(1);
    expect(result.removed).toEqual(
      expect.arrayContaining([
        'script',
        'style',
        'event-handler',
        'unsafe-url',
        'hidden-content',
      ]),
    );
  });
});

describe('formatting', () => {
  const content = makeContent(`
    <h2>Notes</h2>
    <p>Hello <strong>world</strong></p>
    <table><thead><tr><th>Key</th><th>Value</th></tr></thead>
      <tbody><tr><td>mode</td><td>safe</td></tr></tbody></table>
    <img src="/cover.png" alt="Cover">
  `);

  it('keeps semantic DOM, table and image for rich text', () => {
    const formatted = formatClipboardContent(content, 'rich-text');

    expect(formatted.html).toContain('<h2>Notes</h2>');
    expect(formatted.html).toContain('<table>');
    expect(formatted.html).toContain('<img src="/cover.png"');
    expect(formatted.html).not.toContain('<script');
  });

  it('converts structure to Markdown for code', () => {
    const formatted = formatClipboardContent(content, 'code');

    expect(formatted.text).toContain('## Notes');
    expect(formatted.text).toContain('**world**');
    expect(formatted.text).toContain('| Key | Value |');
    expect(formatted.text).toContain('| mode | safe |');
    expect(formatted.text).toContain('![Cover](/cover.png)');
    expect(formatted.text).not.toContain('<table>');
  });

  it('turns plain-text image references into one rich image and one code reference', () => {
    const plain = createClipboardContent({
      text: 'Caption\n\n![Cover](/cover.png)',
      source: 'text-fallback',
    });

    const rich = formatClipboardContent(plain, 'rich-text');
    const code = formatClipboardContent(plain, 'code');

    expect(rich.html?.match(/<img /g)).toHaveLength(1);
    expect(rich.html).not.toContain('![Cover]');
    expect(code.text.match(/!\[Cover\]\(\/cover\.png\)/g)).toHaveLength(1);
  });

  it('escapes script-looking plain text instead of creating an element', () => {
    const plain = createClipboardContent({
      text: '<script>window.pwned = true</script>',
      source: 'text-fallback',
    });
    const formatted = formatClipboardContent(plain, 'rich-text');

    expect(formatted.html).toContain('&lt;script&gt;');
    expect(formatted.html).not.toContain('<script>');
  });
});

describe('ClipboardAdapter', () => {
  it('inserts safe rich text once and prevents the browser default paste', async () => {
    const adapter = new ClipboardAdapter();
    const target = document.createElement('div');
    target.contentEditable = 'true';
    document.body.append(target);
    const event = fakePasteEvent(
      'Visible',
      '<p>Visible</p><script>window.pwned = true</script><p style="display:none">duplicate</p>',
    );

    const outcome = await adapter.paste(event, {
      element: target,
      surface: 'rich-text',
    });

    expect(event.preventDefault).toHaveBeenCalledOnce();
    expect(target.querySelectorAll('p')).toHaveLength(1);
    expect(target.textContent).toBe('Visible');
    expect(target.querySelector('script')).toBeNull();
    expect(outcome.source).toBe('paste-event');
  });

  it('inserts normalized text at the code caret', async () => {
    const adapter = new ClipboardAdapter();
    const target = document.createElement('textarea');
    target.value = 'start\nend';
    target.setSelectionRange(6, 6);
    document.body.append(target);

    await adapter.paste(
      fakePasteEvent('Hello,\nworld', '<h2>Hello,</h2><p>world</p>'),
      { element: target, surface: 'code' },
    );

    expect(target.value).toBe('start\n## Hello,\n\nworld\nend');
  });

  it('still pastes event text when read permission is revoked', async () => {
    const adapter = new ClipboardAdapter({
      permissionGranted: () => false,
      navigator: {
        clipboard: {
          read: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
          readText: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
        },
      } as unknown as Navigator,
    });
    const target = document.createElement('textarea');
    document.body.append(target);

    const outcome = await adapter.paste(fakePasteEvent('plain fallback'), {
      element: target,
      surface: 'code',
    });

    expect(target.value).toBe('plain fallback');
    expect(outcome.degraded).toBe(false);
    expect(outcome.source).toBe('paste-event');
  });

  it('reports a safe fallback when async clipboard access is denied', async () => {
    const adapter = new ClipboardAdapter({
      navigator: {
        clipboard: {
          read: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
          readText: vi.fn().mockRejectedValue(new DOMException('Denied', 'NotAllowedError')),
        },
      } as unknown as Navigator,
    });

    const result = await adapter.read();

    expect(result.degraded).toBe(true);
    expect(result.content.text).toBe('');
    expect(result.message).toContain('Ctrl/⌘+V');
  });

  it('marks capabilities as denied when the host revokes read permission', async () => {
    const adapter = new ClipboardAdapter({ permissionGranted: () => false });

    const capabilities = await adapter.getCapabilities();

    expect(capabilities.read).toBe(false);
    expect(capabilities.permission).toBe('denied');
    expect(capabilities.reason).toContain('纯文本');
  });

  it('sanitizes before writing so copy-paste cannot reintroduce hidden content', async () => {
    let written: Record<string, Blob> | undefined;
    vi.stubGlobal('ClipboardItem', MockClipboardItem);
    const adapter = new ClipboardAdapter({
      navigator: {
        clipboard: {
          write: vi.fn(async (items: MockClipboardItem[]) => {
            written = items[0].data;
          }),
        },
      } as unknown as Navigator,
    });

    const writeResult = await adapter.write({
      text: 'Visible copy',
      html: '<p>Visible copy</p><script>window.pwned = true</script><div hidden>duplicate</div>',
    });

    expect(writeResult.ok).toBe(true);
    const copiedHtml = await readBlob(written?.['text/html'] as Blob);
    const copiedText = await readBlob(written?.['text/plain'] as Blob);
    expect(copiedHtml).toBe('<p>Visible copy</p>');
    expect(copiedText).toBe('Visible copy');

    const pasted = await adapter.paste(fakePasteEvent(copiedText ?? '', copiedHtml), {
      element: document.createElement('div'),
      surface: 'rich-text',
    });
    expect(pasted.formatted.html).toBe('<p>Visible copy</p>');
    expect(pasted.formatted.html).not.toContain('script');
  });
});
