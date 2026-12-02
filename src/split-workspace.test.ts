import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './index.js';
import { SplitDivider } from './split-divider.js';
import { SplitPanel } from './split-panel.js';
import { SplitWorkspace } from './split-workspace.js';

const HOST_WIDTH = 908; // 3 panels + 2 dividers of 8px => 892 available

function mockRect(width: number, height = 600): void {
  Element.prototype.getBoundingClientRect = function mockedRect() {
    return {
      x: 0,
      y: 0,
      top: 0,
      left: 0,
      right: width,
      bottom: height,
      width,
      height,
      toJSON() {},
    } as DOMRect;
  };
}

async function buildWorkspace(
  attributes: Record<string, string> = {},
): Promise<SplitWorkspace> {
  const workspace = document.createElement('split-workspace') as SplitWorkspace;
  workspace.setAttribute('id', 'test-workspace');
  for (const [name, value] of Object.entries(attributes)) {
    workspace.setAttribute(name, value);
  }
  const names = ['explorer', 'editor', 'inspector'];
  for (const name of names) {
    const panel = document.createElement('split-panel') as SplitPanel;
    panel.setAttribute('name', name);
    panel.setAttribute('label', name);
    panel.setAttribute('min-size', '160');
    panel.textContent = name;
    workspace.appendChild(panel);
  }
  document.body.appendChild(workspace);
  await Promise.resolve();
  return workspace;
}

describe('split-workspace', () => {
  beforeEach(() => {
    mockRect(HOST_WIDTH);
    window.localStorage.clear();
  });

  afterEach(() => {
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('renders one divider between each adjacent panel', async () => {
    const workspace = await buildWorkspace();
    const dividers = Array.from(workspace.children).filter(
      (child) => child instanceof SplitDivider,
    );
    expect(dividers.length).toBe(2);
    expect(workspace.panels.length).toBe(3);
  });

  it('distributes available space evenly on first render', async () => {
    const workspace = await buildWorkspace();
    const sizes = workspace.states.map((state) => state.size);
    const total = sizes.reduce((sum, size) => sum + size, 0);
    expect(total).toBeCloseTo(892, 0);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it('exposes accessible separator semantics', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    expect(divider.getAttribute('role')).toBe('separator');
    expect(divider.tabIndex).toBe(0);
    expect(divider.getAttribute('aria-orientation')).toBe('horizontal');
    expect(divider.getAttribute('aria-label')).toContain('explorer');
    expect(divider.getAttribute('aria-label')).toContain('editor');
    expect(divider.getAttribute('aria-valuetext')).toContain('pixels wide');
  });

  it('resizes adjacent panels from a pointer drag', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    const before = workspace.states.map((state) => state.size);

    divider.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerId: 1,
        button: 0,
        clientX: 0,
        bubbles: true,
      }),
    );
    divider.dispatchEvent(
      new PointerEvent('pointermove', {
        pointerId: 1,
        clientX: 60,
        bubbles: true,
      }),
    );
    divider.dispatchEvent(
      new PointerEvent('pointerup', { pointerId: 1, bubbles: true }),
    );

    const after = workspace.states.map((state) => state.size);
    expect(after[0]).toBe(before[0] + 60);
    expect(after[1]).toBe(before[1] - 60);
    expect(after[0] + after[1]).toBeCloseTo(before[0] + before[1], 5);
  });

  it('supports keyboard resizing with arrow keys and shift modifier', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    const before = workspace.states.map((state) => state.size);

    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    let after = workspace.states.map((state) => state.size);
    expect(after[0]).toBe(before[0] + 16);

    divider.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowLeft',
        shiftKey: true,
        bubbles: true,
      }),
    );
    after = workspace.states.map((state) => state.size);
    expect(after[0]).toBe(before[0] - 32);
  });

  it('clamps keyboard resizing at panel minimums', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    for (let step = 0; step < 100; step += 1) {
      divider.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }),
      );
    }
    expect(workspace.states[0].size).toBe(160);
    expect(workspace.states[1].size).toBeGreaterThanOrEqual(160);
  });

  it('resets only the adjacent pair on double click', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    const untouched = workspace.states[2].size;

    divider.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));

    const states = workspace.states;
    expect(states[0].size).toBeCloseTo(states[1].size, 0);
    expect(states[2].size).toBe(untouched);
  });

  it('resets every panel through resetLayout()', async () => {
    const workspace = await buildWorkspace();
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    workspace.resetLayout();
    const sizes = workspace.states.map((state) => state.size);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it('keeps an explicit track minimum so shrinking the host scrolls', async () => {
    const workspace = await buildWorkspace();
    mockRect(300);
    window.dispatchEvent(new Event('resize'));
    const track = workspace.shadowRoot!.querySelector(
      '.track',
    ) as HTMLElement;
    const minWidth = Number.parseFloat(track.style.minWidth);
    // 3 * 160 minimums + 2 * 8 dividers
    expect(minWidth).toBe(496);
    expect(workspace.states.every((state) => state.size >= 160)).toBe(true);
  });

  it('persists and restores a saved layout', async () => {
    const workspace = await buildWorkspace({ 'auto-save': '' });
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    const savedSizes = workspace.states.map((state) => state.size);

    const rebuilt = await buildWorkspace();
    const restored = rebuilt.states.map((state) => state.size);
    restored.forEach((size, index) => {
      expect(size).toBeCloseTo(savedSizes[index], 0);
    });
  });

  it('supports vertical orientation', async () => {
    const workspace = await buildWorkspace({ orientation: 'vertical' });
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    expect(divider.getAttribute('aria-orientation')).toBe('vertical');
    const before = workspace.states.map((state) => state.size);
    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(workspace.states[0].size).toBe(before[0] + 16);
  });

  it('falls back to an even layout when saved data is corrupt', async () => {
    window.localStorage.setItem(
      'split-workspace:test-workspace',
      '{broken-json',
    );
    const workspace = await buildWorkspace();
    const sizes = workspace.states.map((state) => state.size);
    expect(sizes.length).toBe(3);
    expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
  });

  it('emits layout change and saved events with panel snapshots', async () => {
    const workspace = await buildWorkspace({ 'auto-save': '' });
    const changes: unknown[] = [];
    const saved: unknown[] = [];
    workspace.addEventListener('split-layout-change', (event) => {
      changes.push((event as CustomEvent).detail);
    });
    workspace.addEventListener('split-layout-saved', (event) => {
      saved.push((event as CustomEvent).detail);
    });
    const divider = workspace.querySelector('split-divider') as SplitDivider;
    divider.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }),
    );
    expect(changes.length).toBeGreaterThan(0);
    expect(saved.length).toBeGreaterThan(0);
    const detail = saved[0] as { panels: Array<{ id: string; size: number }> };
    expect(detail.panels[0].id).toBe('explorer');
  });

  it('does not shrink panels below their minimums inside an overflowing host', async () => {
    const workspace = await buildWorkspace();
    const track = workspace.shadowRoot!.querySelector(
      '.track',
    ) as HTMLElement;
    // The track minimum is computed up-front from the panel minimums even
    // before any resize event fires.
    expect(Number.parseFloat(track.style.minWidth)).toBe(496);
    expect(
      workspace.states.every((state) => state.size >= state.minSize),
    ).toBe(true);
  });
});
