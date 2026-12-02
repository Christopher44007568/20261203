import { beforeAll, describe, expect, it } from 'vitest';
import { ClipboardBridge } from './clipboard-bridge';

beforeAll(() => {
  if (!customElements.get('clipboard-bridge-test')) {
    customElements.define('clipboard-bridge-test', ClipboardBridge);
  }
});

function pasteEvent(html: string, text = ''): Event {
  const event = new Event('paste', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'clipboardData', {
    value: {
      files: [],
      getData: (type: string) => {
        if (type === 'text/html') return html;
        if (type === 'text/plain') return text;
        return '';
      },
    },
  });
  return event;
}

describe('ClipboardBridge', () => {
  it('renders both targets and inserts the safe representation into each', async () => {
    const element = document.createElement(
      'clipboard-bridge-test',
    ) as ClipboardBridge;
    document.body.append(element);
    await element.updateComplete;

    const root = element.shadowRoot;
    const rich = root?.querySelector<HTMLElement>('.rich-canvas');
    const code = root?.querySelector<HTMLTextAreaElement>('.code-canvas');
    expect(rich).not.toBeNull();
    expect(code).not.toBeNull();

    const source = `
      <h2>Safe title</h2>
      <table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table>
      <img src="/cover.png" alt="Cover">
      <script>window.pwned = true</script>
    `;

    rich?.dispatchEvent(pasteEvent(source));
    await element.updateComplete;

    expect(rich?.querySelector('h2')?.textContent).toBe('Safe title');
    expect(rich?.querySelector('table')).not.toBeNull();
    expect(rich?.querySelector('img')?.getAttribute('src')).toBe('/cover.png');
    expect(rich?.querySelector('script')).toBeNull();

    code?.dispatchEvent(pasteEvent(source));
    await element.updateComplete;

    expect(code?.value).toContain('## Safe title');
    expect(code?.value).toContain('| A | B |');
    expect(code?.value).toContain('![Cover](/cover.png)');
    expect(code?.value).not.toContain('<script>');
  });
});
