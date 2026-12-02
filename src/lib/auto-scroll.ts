export interface AutoScrollConfig {
	/** 触发自动滚动的边缘热区高度（px） */
	readonly edgeZone: number;
	/** 最大滚动速度（px/秒） */
	readonly maxSpeed: number;
}

export const DEFAULT_AUTO_SCROLL: AutoScrollConfig = { edgeZone: 64, maxSpeed: 720 };

/**
 * 根据指针相对视口的 y 坐标计算本帧滚动增量。
 * 返回 0 表示不在热区内；热区越深速度越快，首末边界由浏览器 clamp。
 */
export function scrollDeltaForPointer(
	clientY: number,
	viewportTop: number,
	viewportHeight: number,
	deltaSeconds: number,
	config: AutoScrollConfig = DEFAULT_AUTO_SCROLL
): number {
	const topDistance = clientY - viewportTop;
	if (topDistance < 0 || topDistance > viewportHeight) {
		return 0;
	}
	if (topDistance < config.edgeZone) {
		const factor = (config.edgeZone - topDistance) / config.edgeZone;
		return -config.maxSpeed * factor * deltaSeconds;
	}
	const bottomDistance = viewportTop + viewportHeight - clientY;
	if (bottomDistance < config.edgeZone) {
		const factor = (config.edgeZone - bottomDistance) / config.edgeZone;
		return config.maxSpeed * factor * deltaSeconds;
	}
	return 0;
}

/** 把目标滚动位置钳制到 [0, maxScrollTop]，杜绝越过首末边界 */
export function clampScrollTop(scrollTop: number, maxScrollTop: number): number {
	if (!(maxScrollTop >= 0)) {
		return 0;
	}
	return Math.max(0, Math.min(maxScrollTop, scrollTop));
}
