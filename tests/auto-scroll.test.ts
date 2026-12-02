import { describe, expect, it } from 'vitest';
import { clampScrollTop, scrollDeltaForPointer } from '../src/lib/auto-scroll';

describe('scrollDeltaForPointer', () => {
	const top = 100;
	const height = 600;

	it('指针在视口中央时不滚动', () => {
		expect(scrollDeltaForPointer(400, top, height, 0.016)).toBe(0);
	});

	it('指针在顶部热区时向上滚动，越靠近边缘速度越快', () => {
		const shallow = scrollDeltaForPointer(50, 0, height, 0.1);
		const deep = scrollDeltaForPointer(5, 0, height, 0.1);
		expect(shallow).toBeLessThan(0);
		expect(deep).toBeLessThan(shallow);
	});

	it('指针在底部热区时向下滚动', () => {
		const delta = scrollDeltaForPointer(690, top, height, 0.1);
		expect(delta).toBeGreaterThan(0);
	});

	it('指针离开视口时不产生滚动', () => {
		expect(scrollDeltaForPointer(50, top, height, 0.1)).toBe(0);
		expect(scrollDeltaForPointer(760, top, height, 0.1)).toBe(0);
	});
});

describe('clampScrollTop', () => {
	it('把滚动位置硬钳制在 [0, maxScrollTop]，首尾之外不跳项', () => {
		expect(clampScrollTop(-500, 1000)).toBe(0);
		expect(clampScrollTop(1200, 1000)).toBe(1000);
		expect(clampScrollTop(420, 1000)).toBe(420);
		expect(clampScrollTop(100, -1)).toBe(0);
	});
});
