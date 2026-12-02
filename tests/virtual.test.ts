import { describe, expect, it } from 'vitest';
import { computeVirtualWindow, contentOffsetFromClientY } from '../src/lib/virtual';

describe('computeVirtualWindow', () => {
	it('按滚动位置计算渲染窗口并预渲染 overscan 行', () => {
		const win = computeVirtualWindow({
			count: 100_000,
			rowHeight: 36,
			scrollTop: 1000,
			viewportHeight: 720,
			overscan: 6
		});
		expect(win.start).toBe(21);
		expect(win.end).toBe(54);
		expect(win.contentHeight).toBe(3_600_000);
		expect(win.offsetY).toBe(21 * 36);
	});

	it('顶部滚动时 start 不小于 0', () => {
		const win = computeVirtualWindow({
			count: 100,
			rowHeight: 36,
			scrollTop: 0,
			viewportHeight: 360,
			overscan: 6
		});
		expect(win.start).toBe(0);
		expect(win.end).toBe(16);
	});

	it('滚到底部时 end 不超过最后一行', () => {
		const win = computeVirtualWindow({
			count: 100,
			rowHeight: 36,
			scrollTop: 3600 - 360,
			viewportHeight: 360,
			overscan: 6
		});
		expect(win.end).toBe(99);
	});

	it('空列表返回空窗口', () => {
		const win = computeVirtualWindow({
			count: 0,
			rowHeight: 36,
			scrollTop: 0,
			viewportHeight: 360,
			overscan: 6
		});
		expect(win.end).toBe(-1);
		expect(win.contentHeight).toBe(0);
	});
});

describe('contentOffsetFromClientY', () => {
	it('由 clientY、视口顶与 scrollTop 求内容坐标', () => {
		expect(contentOffsetFromClientY(400, 120, 1000)).toBe(1280);
	});
});
