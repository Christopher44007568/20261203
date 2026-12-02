import { describe, expect, it } from 'vitest';
import { DRAG_THRESHOLD_PX, startDrag, updateDrag } from '../src/lib/drag';
import type { DragGeometry } from '../src/lib/drag';
import { reorder } from '../src/lib/reorder';
import type { ListItem } from '../src/lib/types';

function items(n: number): ListItem[] {
	return Array.from({ length: n }, (_, i) => ({ id: i + 1, label: `#${i + 1}` }));
}

function geometry(overrides: Partial<DragGeometry> = {}): DragGeometry {
	return {
		clientY: 100,
		viewportRectTop: 0,
		scrollTop: 0,
		rowHeight: 36,
		...overrides
	};
}

describe('startDrag', () => {
	it('按下未选中行时只拖动该行', () => {
		const session = startDrag(items(10), 3, new Set(), geometry());
		expect(session.state.draggedIds).toEqual([4]);
		expect([...session.state.draggedIndices]).toEqual([3]);
	});

	it('按下已选中行时拖动整个选择集合并保持顺序', () => {
		const selection = new Set([2, 5]);
		const session = startDrag(items(10), 1, selection, geometry());
		expect(session.state.draggedIds).toEqual([2, 5]);
		expect([...session.state.draggedIndices]).toEqual([1, 4]);
	});

	it('会话保留按下瞬间的顺序与选择快照供取消恢复', () => {
		const selection = new Set([2]);
		const session = startDrag(items(5), 1, selection, geometry());
		expect(session.state.selectionAtStart).toEqual(new Set([2]));
		expect(session.state.orderAtStart.map((item) => item.id)).toEqual([1, 2, 3, 4, 5]);
	});
});

describe('updateDrag', () => {
	it('移动未超过阈值时不激活，落点保持原位', () => {
		const session = startDrag(items(10), 2, new Set(), geometry({ clientY: 100 }));
		const next = updateDrag(session, geometry({ clientY: 100 + DRAG_THRESHOLD_PX - 1 }));
		expect(next.active).toBe(false);
	});

	it('超过阈值后激活并按指针位置更新落点', () => {
		const session = startDrag(items(10), 2, new Set(), geometry({ clientY: 100 }));
		const next = updateDrag(session, geometry({ clientY: 280 }));
		expect(next.active).toBe(true);
		// 280/36 = 行 7 下半 -> 原始边界 8；拖动下标 2 的块底是 3，
		// 映射为完整边界 9（块后第一条剩余条目的下标）
		expect(next.dropIndex).toBe(9);
	});

	it('指针不动但自动滚动改变 scrollTop 时落点跟随更新', () => {
		const session = startDrag(items(10), 0, new Set(), geometry({ clientY: 100 }));
		updateDrag(session, geometry({ clientY: 110 }));
		const scrolled = updateDrag(
			session,
			geometry({ clientY: 110, scrollTop: 360 })
		);
		// 内容坐标 = 110 + 360 = 470 -> 行 13，钳制到列表尾部边界 10
		expect(scrolled.dropIndex).toBe(10);
	});

	it('跨视口长距离滚动后落点始终在合法边界内，且重排不丢项', () => {
		const big = items(1000);
		const session = startDrag(big, 10, new Set([11]), geometry({ clientY: 360 }));
		let state = session.state;
		for (const scrollTop of [0, 5000, 15_000, 30_000, 35_820]) {
			session.state = state;
			state = updateDrag(session, geometry({ clientY: 300, scrollTop }));
			expect(state.dropIndex).toBeGreaterThanOrEqual(0);
			expect(state.dropIndex).toBeLessThanOrEqual(1000);
		}
		// 最终落点提交后仍是 1000 个互不重复的条目
		const result = reorder(big, state.draggedIndices, state.dropIndex);
		expect(result.items).toHaveLength(1000);
		expect(new Set(result.items.map((item) => item.id)).size).toBe(1000);
	});

	it('落点始终落在拖动区块外，不会插入被拖动条目之间', () => {
		const session = startDrag(items(10), 4, new Set([5, 6, 7]), geometry());
		expect([...session.state.draggedIndices]).toEqual([4, 5, 6]);
		for (let y = 0; y <= 400; y += 17) {
			const next = updateDrag(session, geometry({ clientY: y }));
			// 合法边界为拖动块的外侧：块顶 4 或块底 7，绝不会落在 5、6 之间
			expect([5]).not.toContain(next.dropIndex);
			expect([6]).not.toContain(next.dropIndex);
			expect(next.dropIndex).toBeGreaterThanOrEqual(0);
			expect(next.dropIndex).toBeLessThanOrEqual(10);
		}
	});

	it('状态未变化时返回同一引用，避免无谓刷新', () => {
		const session = startDrag(items(10), 2, new Set(), geometry());
		const next = updateDrag(session, geometry({ clientY: 101 }));
		expect(next).toBe(session.state);
	});
});
