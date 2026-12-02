import { describe, expect, it } from 'vitest';
import {
	boundaryFromClientOffset,
	buildPrefixNonDragged,
	normalizeIndices,
	reorder,
	toFilteredPosition,
	toFullBoundary
} from '../src/lib/reorder';
import type { ListItem } from '../src/lib/types';

function items(n: number): ListItem[] {
	return Array.from({ length: n }, (_, i) => ({ id: i + 1, label: `#${i + 1}` }));
}

function idsOf(result: ListItem[]): number[] {
	return result.map((item) => item.id);
}

describe('normalizeIndices', () => {
	it('去重、升序并拒绝越界下标', () => {
		expect([...normalizeIndices([3, 1, 3, 0], 5)]).toEqual([0, 1, 3]);
		expect(() => normalizeIndices([5], 5)).toThrow(RangeError);
		expect(() => normalizeIndices([-1], 5)).toThrow(RangeError);
	});
});

describe('前缀和与边界映射', () => {
	// 列表 5 项，拖动下标 1 和 3（id 2、4），剩余 [1,3,5]
	const dragged = Int32Array.from([1, 3]);
	const prefix = buildPrefixNonDragged(dragged, 5);

	it('prefix 统计每个位置之前的未拖动条目数', () => {
		expect([...prefix]).toEqual([0, 1, 1, 2, 2, 3]);
	});

	it('拖动区块内的所有完整边界映射到同一过滤位置', () => {
		// 边界 1、2 落在首个拖动区块（下标 1）内部，过滤位置恒为 1；
		// 边界 3、4 落在第二个拖动区块（下标 3）内部，过滤位置恒为 2
		for (const boundary of [1, 2]) {
			expect(toFilteredPosition(boundary, prefix)).toBe(1);
		}
		for (const boundary of [3, 4]) {
			expect(toFilteredPosition(boundary, prefix)).toBe(2);
		}
		expect(toFilteredPosition(0, prefix)).toBe(0);
		expect(toFilteredPosition(5, prefix)).toBe(3);
	});

	it('过滤位置映射回的完整边界不会落在拖动区块内部', () => {
		expect(toFullBoundary(0, prefix)).toBe(2);
		expect(toFullBoundary(1, prefix)).toBe(4);
		expect(toFullBoundary(2, prefix)).toBe(5);
		expect(toFullBoundary(3, prefix)).toBe(5);
	});
});

describe('reorder', () => {
	it('单条目拖到顶部，不丢项不重复', () => {
		const result = reorder(items(5), Int32Array.from([3]), 0);
		expect(idsOf(result.items)).toEqual([4, 1, 2, 3, 5]);
		expect(result.insertedAt).toBe(0);
	});

	it('单条目拖到底部', () => {
		const result = reorder(items(5), Int32Array.from([1]), 5);
		expect(idsOf(result.items)).toEqual([1, 3, 4, 5, 2]);
	});

	it('多选拖动保持块内相对顺序', () => {
		// 拖动 id 2、4，插到末尾
		const result = reorder(items(5), Int32Array.from([1, 3]), 5);
		expect(idsOf(result.items)).toEqual([1, 3, 5, 2, 4]);
	});

	it('多选拖动插到中间', () => {
		// 拖动 id 2、4，完整边界 4（落在下标 3 的拖动块内）-> 过滤位置 2，插在 id 5 之前
		const result = reorder(items(5), Int32Array.from([1, 3]), 4);
		expect(idsOf(result.items)).toEqual([1, 3, 2, 4, 5]);
	});

	it('拖回原槽位时顺序完全不变（单拖动块恒等）', () => {
		const original = items(5);
		// 单个连续拖动块放回原槽位：边界 1/2 都折叠到槽 1，顺序恒等
		const result = reorder(original, Int32Array.from([1, 2]), 1);
		expect(idsOf(result.items)).toEqual([1, 2, 3, 4, 5]);
	});

	it('多个分散拖动块各自保持内部顺序，且无条目丢失', () => {
		const result = reorder(items(5), Int32Array.from([1, 3]), 3);
		expect(idsOf(result.items)).toEqual([1, 3, 2, 4, 5]);
		expect(new Set(idsOf(result.items)).size).toBe(5);
	});

	it('首边界之外与尾边界之外都被钳制，顺序不跳项', () => {
		const top = reorder(items(5), Int32Array.from([2]), -100);
		expect(idsOf(top.items)).toEqual([3, 1, 2, 4, 5]);
		const bottom = reorder(items(5), Int32Array.from([2]), 999);
		expect(idsOf(bottom.items)).toEqual([1, 2, 4, 5, 3]);
	});

	it('空拖动集合返回等长副本', () => {
		const result = reorder(items(3), new Int32Array(0), 1);
		expect(idsOf(result.items)).toEqual([1, 2, 3]);
	});

	it('全选拖动时顺序保持不变', () => {
		const all = Int32Array.from([0, 1, 2, 3, 4]);
		const result = reorder(items(5), all, 4);
		expect(idsOf(result.items)).toEqual([1, 2, 3, 4, 5]);
	});

	it('10 万条规模下结果长度与 id 集合不变', () => {
		const big = items(100_000);
		const result = reorder(big, Int32Array.from([123, 4567, 99_999]), 50_000);
		expect(result.items).toHaveLength(100_000);
		expect(new Set(result.items.map((item) => item.id)).size).toBe(100_000);
		// 三个分散拖动项作为一个整体块插入槽 49998，块前最后剩余项为 id 50000
		expect(result.items[49_997].id).toBe(50_000);
		expect(result.items[49_998].id).toBe(124);
		expect(result.items[49_999].id).toBe(4568);
		expect(result.items[50_000].id).toBe(100_000);
		expect(result.items[50_001].id).toBe(50_001);
	});
});

describe('boundaryFromClientOffset', () => {
	it('行上半判定为前边界，下半判定为后边界', () => {
		expect(boundaryFromClientOffset(10, 36, 10)).toBe(0);
		expect(boundaryFromClientOffset(18, 36, 10)).toBe(1);
		expect(boundaryFromClientOffset(50, 36, 10)).toBe(1);
	});

	it('负偏移与超尾偏移分别钳制到 0 和 n', () => {
		expect(boundaryFromClientOffset(-50, 36, 10)).toBe(0);
		expect(boundaryFromClientOffset(9999, 36, 10)).toBe(10);
	});
});
