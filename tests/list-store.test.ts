import { describe, expect, it } from 'vitest';
import { ListModel } from '../src/lib/list-store.svelte';
import { DRAG_THRESHOLD_PX } from '../src/lib/drag';
import type { DragGeometry } from '../src/lib/drag';
import type { ListItem } from '../src/lib/types';

function items(n: number): ListItem[] {
	return Array.from({ length: n }, (_, i) => ({ id: i + 1, label: `#${i + 1}` }));
}

function geometry(clientY: number, scrollTop = 0): DragGeometry {
	return { clientY, viewportRectTop: 0, scrollTop, rowHeight: 36 };
}

function ids(model: ListModel): number[] {
	return model.items.map((item) => item.id);
}

describe('ListModel 拖拽集成', () => {
	it('单选拖动提交后顺序更新且保持被拖项选中', () => {
		const model = new ListModel(items(6));
		model.beginDrag(1, geometry(36));
		model.updateDrag(geometry(36 + DRAG_THRESHOLD_PX + 100));
		expect(model.isDragging).toBe(true);
		model.commitDrag();
		// 指针 y=140 落在行 3 下半 -> 原始边界 4，折叠到拖动块后的槽 3，id 2 插到 id 5 之后
		expect(ids(model)).toEqual([1, 3, 4, 5, 2, 6]);
		expect([...model.selection]).toEqual([2]);
		expect(model.canUndo).toBe(true);
	});

	it('取消拖拽后顺序与选择集合完全不变', () => {
		const model = new ListModel(items(6));
		model.selectOnly(2);
		model.toggleSelection(4);
		const beforeIds = ids(model);
		const beforeSelection = [...model.selection];

		model.beginDrag(1, geometry(36));
		model.updateDrag(geometry(300));
		expect(model.isDragging).toBe(true);
		model.cancelDrag();

		expect(ids(model)).toEqual(beforeIds);
		expect([...model.selection].sort()).toEqual(beforeSelection.sort());
		expect(model.drag).toBeNull();
		expect(model.canUndo).toBe(false);
	});

	it('未越过阈值松开不会改顺序，也不产生撤销记录', () => {
		const model = new ListModel(items(5));
		model.beginDrag(2, geometry(72));
		model.updateDrag(geometry(73));
		expect(model.isDragging).toBe(false);
		model.commitDrag();
		expect(ids(model)).toEqual([1, 2, 3, 4, 5]);
		expect(model.canUndo).toBe(false);
	});

	it('撤销恢复上一次提交前的顺序与选择，且只有一层', () => {
		const model = new ListModel(items(6));
		model.beginDrag(0, geometry(0));
		model.updateDrag(geometry(200));
		model.commitDrag();
		const firstOrder = ids(model);

		model.beginDrag(4, geometry(144));
		model.updateDrag(geometry(0));
		model.commitDrag();
		expect(ids(model)).not.toEqual(firstOrder);

		model.undo();
		// 只恢复到第二次提交之前（即第一次提交后的状态），而非最初
		expect(ids(model)).toEqual(firstOrder);
		expect(model.canUndo).toBe(false);
		model.undo();
		expect(ids(model)).toEqual(firstOrder);
	});

	it('多选拖动整组移动且块内顺序不变', () => {
		const model = new ListModel(items(8));
		model.selectOnly(2);
		model.toggleSelection(4);
		model.toggleSelection(6);
		model.beginDrag(1, geometry(36));
		expect(model.drag!.state.draggedIds).toEqual([2, 4, 6]);
		model.updateDrag(geometry(260));
		model.commitDrag();
		const result = ids(model);
		expect(new Set(result).size).toBe(8);
		const pos2 = result.indexOf(2);
		expect(result.slice(pos2, pos2 + 3)).toEqual([2, 4, 6]);
		expect([...model.selection].sort()).toEqual([2, 4, 6]);
	});
});
