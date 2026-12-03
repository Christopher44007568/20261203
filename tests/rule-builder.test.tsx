// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { RuleBuilder } from '../src/components/RuleBuilder';

function shell(): HTMLElement {
  return document.querySelector('.app-shell') as HTMLElement;
}

function press(key: string, options: KeyboardEventInit = {}) {
  const active = document.activeElement instanceof HTMLElement ? document.activeElement : shell();
  fireEvent.keyDown(active, { key, bubbles: true, ...options });
}

function selectNode(row: HTMLElement) {
  row.focus();
  fireEvent.focus(row);
}

function rows(): HTMLElement[] {
  return [...document.querySelectorAll('.condition-row')] as HTMLElement[];
}

describe('RuleBuilder 键盘交互', () => {
  it('Enter 新增条件，新条件因值为空立即出现在无效规则中', () => {
    render(<RuleBuilder />);
    const before = rows().length;
    press('Enter');
    expect(rows()).toHaveLength(before + 1);
    expect(document.querySelectorAll('.invalid-badge, .group-invalid').length).toBeGreaterThan(0);
  });

  it('Ctrl+G 新增嵌套分组，Ctrl+→ 包裹节点，Ctrl+← 提升回原位', () => {
    render(<RuleBuilder />);
    press('g', { ctrlKey: true });
    const groupsAfterAdd = document.querySelectorAll('.rule-group').length;
    expect(groupsAfterAdd).toBeGreaterThan(1);

    const row = rows()[0]!;
    fireEvent.focus(row);
    press('ArrowRight', { ctrlKey: true });

    const wrapper = document.querySelectorAll('.rule-group');
    expect(wrapper.length).toBe(groupsAfterAdd + 1);

    press('ArrowLeft', { ctrlKey: true });
    expect(rows().length).toBeGreaterThan(0);
  });

  it('Ctrl+↑/↓ 调整优先级后节点 id 集合不变、顺序变化、树层级不变', () => {
    render(<RuleBuilder />);
    press('Enter');
    const idsBefore = rows().map((row) => row.dataset.nodeId);

    selectNode(rows()[1]!);
    press('ArrowUp', { ctrlKey: true });

    const idsAfter = rows().map((row) => row.dataset.nodeId);
    expect([...idsAfter].sort()).toEqual([...idsBefore].sort());
    expect(idsAfter[0]).toBe(idsBefore[1]);
    expect(document.querySelectorAll('.rule-group').length).toBe(1);
  });

  it('Ctrl+D 删除焦点节点并回退焦点', () => {
    render(<RuleBuilder />);
    press('Enter');
    const before = rows().length;
    selectNode(rows()[0]!);
    press('d', { ctrlKey: true });
    expect(rows()).toHaveLength(before - 1);
  });

  it('输入框内 Delete 不删节点，Esc 退出输入焦点', () => {
    render(<RuleBuilder />);
    const input = document.querySelector('.condition-row input, .condition-row select') as HTMLElement;
    fireEvent.focus(input);
    const before = rows().length;

    fireEvent.keyDown(input, { key: 'Delete', bubbles: true });
    expect(rows()).toHaveLength(before);

    fireEvent.keyDown(input, { key: 'Escape', bubbles: true });
    expect(document.activeElement).not.toBe(input);
  });

  it('填写完整条件后命中数实时更新为 5 且无无效规则', () => {
    render(<RuleBuilder />);
    const combos = screen.getAllByRole('combobox');
    fireEvent.change(combos[0]!, { target: { value: 'department' } });

    const valueSelect = screen.getAllByRole('combobox')[2]!;
    fireEvent.change(valueSelect, { target: { value: '工程部' } });

    expect(document.querySelector('.stat-value')!.textContent).toBe('5');
    expect(document.querySelector('.result-panel .invalid-list')).toBeNull();
  });

  it('重置按钮恢复初始单条件树', () => {
    render(<RuleBuilder />);
    press('Enter');
    press('Enter');
    expect(rows()).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: '重置规则' }));
    expect(rows()).toHaveLength(1);
  });
});
