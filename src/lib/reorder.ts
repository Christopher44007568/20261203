import type { ListItem, ReorderResult } from './types';

/** 校验并复制下标数组，返回升序、去重后的 Int32Array */
export function normalizeIndices(indices: Iterable<number>, length: number): Int32Array {
	const collected: number[] = [];
	for (const index of indices) {
		if (!Number.isInteger(index) || index < 0 || index >= length) {
			throw new RangeError(`下标越界: ${index}，列表长度 ${length}`);
		}
		collected.push(index);
	}
	collected.sort((a, b) => a - b);
	const out = new Int32Array(collected.length);
	let write = 0;
	for (const index of collected) {
		if (write === 0 || out[write - 1] !== index) {
			out[write++] = index;
		}
	}
	return out.slice(0, write);
}

/**
 * 前缀和：prefix[i] = 下标 i 之前（不含 i）未被拖动的条目数。
 * length 为 n+1，prefix[n] 即剩余条目总数。
 */
export function buildPrefixNonDragged(sortedDraggedIndices: Int32Array, length: number): Int32Array {
	const prefix = new Int32Array(length + 1);
	const marker = new Uint8Array(length);
	for (const index of sortedDraggedIndices) {
		marker[index] = 1;
	}
	let nonDraggedCount = 0;
	for (let i = 0; i < length; i++) {
		prefix[i] = nonDraggedCount;
		if (!marker[i]) {
			nonDraggedCount++;
		}
	}
	prefix[length] = nonDraggedCount;
	return prefix;
}

/**
 * 把完整列表边界（0..n）映射为“过滤掉拖动项之后”的插入位置。
 * 同一拖动区块内的任何边界都会得到相同的过滤位置，避免指示线抖动。
 */
export function toFilteredPosition(dropBoundary: number, prefix: Int32Array): number {
	const n = prefix.length - 1;
	const clamped = Math.max(0, Math.min(n, dropBoundary));
	return prefix[clamped];
}

/**
 * 把过滤空间的插入位置映射回完整列表边界：
 * 即第 f 个未拖动条目的下标；f 等于剩余条目数时返回 n（列表底部）。
 */
export function toFullBoundary(filteredPosition: number, prefix: Int32Array): number {
	const n = prefix.length - 1;
	const remaining = prefix[n];
	const f = Math.max(0, Math.min(remaining, filteredPosition));
	if (remaining === 0 || f === remaining) {
		return n;
	}
	// 第 f 个未拖动条目（0 基）所在的完整下标：找首个满足 prefix[k] === f + 1
	// 且 k 本身不是拖动项的位置，即块后第一条剩余行，指示线画在它上方
	let lo = 0;
	let hi = n;
	while (lo < hi) {
		const mid = (lo + hi) >>> 1;
		if (prefix[mid] > f) {
			hi = mid;
		} else {
			lo = mid + 1;
		}
	}
	// lo 是首个 prefix 值为 f+1 的位置；若它是拖动项，继续前进到下一条剩余行
	while (lo < n && prefix[lo + 1] === prefix[lo]) {
		lo++;
	}
	return lo;
}

/**
 * 执行重排（块拆分 + 槽位算法）：
 * 原列表按拖动标记拆成若干未拖动段与拖动段；未拖动段保持相对顺序并
 * 作为“槽”依次排列，所有拖动段按原始顺序整体插入到目标槽位。
 * 目标边界落在拖动区块内部时会折叠到该区块前面的槽，因此落点永远
 * 不会拆开拖动块，也不会跳过任何条目。
 */
export function reorder(
	items: readonly ListItem[],
	sortedDraggedIndices: Int32Array,
	dropBoundary: number
): ReorderResult {
	const n = items.length;
	if (sortedDraggedIndices.length === 0) {
		return { items: items.slice(), insertedAt: 0 };
	}
	const marker = new Uint8Array(n);
	for (const index of sortedDraggedIndices) {
		marker[index] = 1;
	}
	const prefix = buildPrefixNonDragged(sortedDraggedIndices, n);
	const slotCount = prefix[n] + 1;
	const targetSlot = Math.max(0, Math.min(slotCount - 1, toFilteredPosition(dropBoundary, prefix)));

	// 固定 remainingCount+1 个槽（含首尾空槽），每个未拖动条目单独占一个槽；
	// 空槽必须显式保留，否则列表以拖动项开头/结尾时槽位会错位
	const remainingSlots: (ListItem[] | null)[] = new Array(slotCount).fill(null);
	const draggedBlocks: ListItem[][] = [];
	let slotCursor = 0;
	let current: ListItem[] = [];
	let currentIsDragged = marker[0] === 1;
	for (let i = 0; i < n; i++) {
		const isDragged = marker[i] === 1;
		if (isDragged !== currentIsDragged) {
			if (currentIsDragged) {
				draggedBlocks.push(current);
			} else {
				for (const item of current) {
					remainingSlots[slotCursor++] = [item];
				}
			}
			current = [];
			currentIsDragged = isDragged;
		}
		current.push(items[i]);
	}
	if (currentIsDragged) {
		draggedBlocks.push(current);
	} else {
		for (const item of current) {
			remainingSlots[slotCursor++] = [item];
		}
	}

	const next = new Array<ListItem>(n);
	let write = 0;
	let insertedAt = 0;
	let blockCursor = 0;
	for (let slot = 0; slot < slotCount; slot++) {
		if (slot === targetSlot) {
			insertedAt = write;
			while (blockCursor < draggedBlocks.length) {
				for (const item of draggedBlocks[blockCursor++]) {
					next[write++] = item;
				}
			}
		}
		const segment = remainingSlots[slot];
		if (segment) {
			for (const item of segment) {
				next[write++] = item;
			}
		}
	}
	return { items: next, insertedAt };
}

/** 由指针的内容坐标（clientY - 列表顶 + scrollTop）求完整列表原始边界 */
export function boundaryFromClientOffset(
	contentOffsetY: number,
	rowHeight: number,
	count: number
): number {
	if (contentOffsetY <= 0) {
		return 0;
	}
	const row = Math.floor(contentOffsetY / rowHeight);
	const inside = contentOffsetY - row * rowHeight;
	const boundary = row + (inside >= rowHeight / 2 ? 1 : 0);
	return Math.max(0, Math.min(count, boundary));
}
