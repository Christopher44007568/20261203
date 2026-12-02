import {
	boundaryFromClientOffset,
	buildPrefixNonDragged,
	normalizeIndices,
	toFilteredPosition,
	toFullBoundary
} from './reorder';
import { contentOffsetFromClientY } from './virtual';
import type { DragState, ListItem } from './types';

/** 指针移动超过该阈值（px）才真正进入拖动态，避免与点击选择冲突 */
export const DRAG_THRESHOLD_PX = 4;

export interface DragSession {
	readonly pointerStartY: number;
	readonly viewportRectTop: number;
	state: DragState;
}

export interface DragGeometry {
	readonly clientY: number;
	readonly viewportRectTop: number;
	readonly scrollTop: number;
	readonly rowHeight: number;
}

/**
 * 创建拖拽会话：
 * 按下的行若已在选择集合内则拖动整个集合，否则只拖动该行并把它作为新选择。
 */
export function startDrag(
	items: readonly ListItem[],
	rowIndex: number,
	selection: ReadonlySet<number>,
	geometry: DragGeometry
): DragSession {
	const pressedId = items[rowIndex].id;
	let draggedIds: number[];
	if (selection.has(pressedId)) {
		const selected = new Set(selection);
		draggedIds = items.map((item) => item.id).filter((id) => selected.has(id));
	} else {
		draggedIds = [pressedId];
	}
	const indexById = new Map<number, number>();
	items.forEach((item, index) => indexById.set(item.id, index));
	const draggedIndices = normalizeIndices(
		draggedIds.map((id) => indexById.get(id)!),
		items.length
	);
	const prefixNonDragged = buildPrefixNonDragged(draggedIndices, items.length);
	// 起点边界取行下方：候选位置天然处于拖动块之后，无移动时重排为恒等
	const startBoundary = rowIndex + 1;
	const dropIndex = toFullBoundary(
		toFilteredPosition(startBoundary, prefixNonDragged),
		prefixNonDragged
	);
	const state: DragState = {
		draggedIds,
		draggedIndices,
		prefixNonDragged,
		selectionAtStart: new Set(selection),
		orderAtStart: items.slice(),
		dropIndex,
		active: false
	};
	return { pointerStartY: geometry.clientY, viewportRectTop: geometry.viewportRectTop, state };
}

/**
 * 根据当前指针位置与滚动位置计算新的拖拽状态。
 * 滚动变化（自动滚动）时即使指针不动也会重新计算落点。
 */
export function updateDrag(
	session: DragSession,
	geometry: DragGeometry
): DragState {
	const { state, pointerStartY } = session;
	const active = state.active || Math.abs(geometry.clientY - pointerStartY) >= DRAG_THRESHOLD_PX;
	const offsetY = contentOffsetFromClientY(
		geometry.clientY,
		geometry.viewportRectTop,
		geometry.scrollTop
	);
	const rawBoundary = boundaryFromClientOffset(offsetY, geometry.rowHeight, state.orderAtStart.length);
	const filtered = toFilteredPosition(rawBoundary, state.prefixNonDragged);
	const dropIndex = toFullBoundary(filtered, state.prefixNonDragged);
	if (active === state.active && dropIndex === state.dropIndex) {
		return state;
	}
	return { ...state, active, dropIndex };
}
