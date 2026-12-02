import { describe, expect, it } from 'vitest';
import { SelectionModel } from '../src/lib/selection';

describe('SelectionModel', () => {
	const ordered = [10, 20, 30, 40, 50];
	const indexOf = (id: number): number => ordered.indexOf(id);

	it('单击只保留当前项', () => {
		const model = new SelectionModel(indexOf);
		model.selectOnly(30);
		expect([...model.snapshot()]).toEqual([30]);
		model.selectOnly(50);
		expect([...model.snapshot()]).toEqual([50]);
	});

	it('Ctrl 切换增删条目', () => {
		const model = new SelectionModel(indexOf);
		model.selectOnly(10);
		model.toggle(30);
		expect(model.has(30)).toBe(true);
		model.toggle(10);
		expect(model.has(10)).toBe(false);
		expect(model.size).toBe(1);
	});

	it('Shift 从锚点展开区间，双向均可', () => {
		const model = new SelectionModel(indexOf);
		model.selectOnly(20);
		model.selectRange(40, ordered);
		expect([...model.snapshot()].sort()).toEqual([20, 30, 40]);
		model.selectRange(10, ordered);
		expect([...model.snapshot()].sort()).toEqual([10, 20, 30, 40]);
	});

	it('无锚点时 Shift 退化为单选', () => {
		const model = new SelectionModel(indexOf);
		model.selectRange(30, ordered);
		expect([...model.snapshot()]).toEqual([30]);
	});

	it('restore 原样恢复取消拖拽前的集合', () => {
		const model = new SelectionModel(indexOf);
		model.selectOnly(10);
		model.toggle(50);
		const snapshot = model.snapshot();
		model.clear();
		expect(model.size).toBe(0);
		model.restore(snapshot);
		expect([...model.snapshot()].sort()).toEqual([10, 50]);
	});

	it('selectAll 与 clear', () => {
		const model = new SelectionModel(indexOf);
		model.selectAll(ordered);
		expect(model.size).toBe(5);
		model.clear();
		expect(model.size).toBe(0);
	});
});
