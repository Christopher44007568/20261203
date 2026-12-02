export interface VirtualWindow {
	/** 第一个需要渲染的下标 */
	readonly start: number;
	/** 最后一个需要渲染的下标（含） */
	readonly end: number;
	/** 占位内容总高度（px），撑出真实滚动条 */
	readonly contentHeight: number;
	/** 渲染行相对视口顶部的偏移（px） */
	readonly offsetY: number;
}

export interface VirtualOptions {
	readonly count: number;
	readonly rowHeight: number;
	readonly scrollTop: number;
	readonly viewportHeight: number;
	/** 视口上下额外预渲染的行数，滚动时不露白 */
	readonly overscan: number;
}

export function computeVirtualWindow(options: VirtualOptions): VirtualWindow {
	const { count, rowHeight, scrollTop, viewportHeight, overscan } = options;
	const contentHeight = count * rowHeight;
	if (count === 0 || viewportHeight <= 0) {
		return { start: 0, end: -1, contentHeight, offsetY: 0 };
	}
	const firstVisible = Math.floor(scrollTop / rowHeight);
	const visibleCount = Math.ceil((scrollTop + viewportHeight) / rowHeight) - firstVisible;
	const start = Math.max(0, firstVisible - overscan);
	const end = Math.min(count - 1, firstVisible + visibleCount + overscan);
	return { start, end, contentHeight, offsetY: start * rowHeight };
}

/** 下标 -> 行顶相对滚动内容的 y 坐标 */
export function rowTop(index: number, rowHeight: number): number {
	return index * rowHeight;
}

/** 指针 clientY 与列表视口矩形 -> 相对滚动内容的 y 坐标 */
export function contentOffsetFromClientY(
	clientY: number,
	viewportRectTop: number,
	scrollTop: number
): number {
	return clientY - viewportRectTop + scrollTop;
}
