import { afterEach, describe, expect, it, vi } from 'vitest';
import './command-palette';
import { CommandIndex } from './command-index';
import type { CommandEntry, PaletteContext } from './model';
import type { CommandPalette } from './command-palette';

const context: PaletteContext = {
  documents: [],
  activeDocumentId: undefined,
  canUndo: false,
  canRedo: false,
  sidebarVisible: true,
  focusMode: false,
  sortMode: 'updated',
  selectedCount: 0,
};

afterEach(() => {
  document.body.replaceChildren();
});

function command(
  id: string,
  title: string,
  aliases: string[],
  scope: CommandEntry['scope'],
  run = () => ({ message: `${id} ran`, tone: 'success' as const }),
): CommandEntry {
  return {
    kind: 'command',
    id,
    title,
    subtitle: `${title}说明`,
    aliases,
    keywords: [],
    scope,
    preview: { summary: `${title}的影响`, effects: ['状态会更新'] },
    run,
  };
}

async function mountPalette(entries: CommandEntry[]): Promise<CommandPalette> {
  const palette = document.createElement('command-palette') as CommandPalette;
  palette.index = new CommandIndex({ commands: entries });
  palette.context = context;
  palette.open = true;
  document.body.append(palette);
  await palette.updateComplete;
  return palette;
}

describe('CommandPalette keyboard behavior', () => {
  it('executes only the currently highlighted result after rapid query changes', async () => {
    const firstRun = vi.fn(() => ({ message: 'first', tone: 'success' as const }));
    const secondRun = vi.fn(() => ({ message: 'second', tone: 'success' as const }));
    const palette = await mountPalette([
      command('command:alpha', 'Alpha 操作', ['alpha'], 'workspace', firstRun),
      command('command:beta', 'Beta 操作', ['beta'], 'workspace', secondRun),
    ]);
    const input = palette.querySelector<HTMLInputElement>('.palette-search-input')!;

    input.value = 'alpha';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    input.value = 'beta';
    input.dispatchEvent(new InputEvent('input', { bubbles: true }));
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await Promise.resolve();

    expect(firstRun).not.toHaveBeenCalled();
    expect(secondRun).toHaveBeenCalledOnce();
  });

  it('does not run a selected command when its context reason disables it', async () => {
    const run = vi.fn(() => ({ message: 'undo', tone: 'success' as const }));
    const disabled: CommandEntry = {
      ...command('command:undo', '撤销变更', ['undo'], 'history', run),
      availability: () => ({
        available: false,
        reason: '没有可撤销的变更',
      }),
    };
    const palette = await mountPalette([disabled]);
    palette.setQuery('undo');
    await palette.updateComplete;

    const input = palette.querySelector<HTMLInputElement>('.palette-search-input')!;
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }),
    );
    await Promise.resolve();

    expect(palette.querySelector('.palette-result.is-disabled')).not.toBeNull();
    expect(palette.querySelector('.palette-result-subtitle')?.textContent).toContain(
      '没有可撤销的变更',
    );
    expect(run).not.toHaveBeenCalled();
  });

  it('supports arrow navigation and Alt+scope shortcuts without a mouse', async () => {
    const palette = await mountPalette([
      command('command:one', '视图命令', ['view-one'], 'view'),
      command('command:two', '文档命令', ['doc-two'], 'documents'),
      command('command:three', '历史命令', ['history-three'], 'history'),
    ]);
    await palette.updateComplete;
    palette.setQuery('命令');
    await palette.updateComplete;
    const input = palette.querySelector<HTMLInputElement>('.palette-search-input')!;

    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: 'ArrowDown',
        bubbles: true,
        cancelable: true,
      }),
    );
    input.dispatchEvent(
      new KeyboardEvent('keydown', {
        key: '2',
        altKey: true,
        bubbles: true,
        cancelable: true,
      }),
    );
    await palette.updateComplete;

    expect(palette.querySelector('.palette-scope.is-active')?.textContent).toContain('文档');
    expect(palette.querySelectorAll('.palette-result')).toHaveLength(1);
  });
});
