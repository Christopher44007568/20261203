import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import { fireEvent, render, cleanup } from '@testing-library/svelte';
import VirtualList from '../src/lib/VirtualList.svelte';
import { ListModel } from '../src/lib/list-store.svelte';
import { ROW_HEIGHT, generateItems } from '../src/lib/data';

class ResizeObserverMock {
	static callback: ((entries: { contentRect: DOMRectReadOnly }[]) => void) | null = null;
	constructor(
		callback: (entries: { contentRect: DOMRectReadOnly }[]) => void
	) {
		ResizeObserverMock.callback = callback;
	}
	observe(): void {}
	unobserve(): void {}
	disconnect(): void {}
}

describe('VirtualList 组件', () => {
	beforeEach(() => {
		ResizeObserverMock.callback = null;
		vi.stubGlobal('ResizeObserver', ResizeObserverMock);
	});

	afterEach(() => {
		cleanup();
		vi.unstubAllGlobals();
	});

	function mount(count = 1000) {
		const model = new ListModel(generateItems(count));
		const result = render(VirtualList, { props: { model } });
		const viewport = result.container.querySelector('.viewport') as HTMLElement;
		Object.defineProperty(viewport, 'clientHeight', {
			configurable: true,
			value: 360
		});
		Object.defineProperty(viewport, 'scrollHeight', {
			configurable: true,
			value: count * ROW_HEIGHT
		});
		return { model, result, viewport };
	}

	async function setViewportHeight(): Promise<void> {
		await vi.waitFor(() => {
			expect(ResizeObserverMock.callback).not.toBeNull();
		});
		ResizeObserverMock.callback!([
			{ contentRect: { height: 360 } as DOMRectReadOnly }
		]);
		await Promise.resolve();
	}

	it('十万条数据只渲染视口附近的少量 DOM 行', () => {
		const { result } = mount(100_000);
		const rows = result.container.querySelectorAll('.row');
		expect(rows.length).toBeLessThan(40);
		const content = result.container.querySelector('.content') as HTMLElement;
		expect(content.style.height).toBe(`${100_000 * ROW_HEIGHT}px`);
	});

	it('指针按下并移动超过阈值后出现放置指示线，提交后顺序变化', async () => {
		const { model, result } = mount(50);
		await setViewportHeight();
		const rows = () => result.container.querySelectorAll('.row');
		const first = rows()[0] as HTMLElement;

		await fireEvent.pointerDown(first, { clientY: 10, button: 0 });
		await fireEvent.pointerMove(window, { clientY: 10 });
		expect(result.container.querySelector('.drop-indicator')).toBeNull();

		await fireEvent.pointerMove(window, { clientY: 200 });
		expect(model.isDragging).toBe(true);
		expect(result.container.querySelector('.drop-indicator')).not.toBeNull();

		await fireEvent.pointerUp(window, {});
		expect(model.drag).toBeNull();
		expect(model.items[0].id).not.toBe(1);
		expect(model.selection.has(1)).toBe(true);
		expect(model.canUndo).toBe(true);
	});

	it('拖拽中按 Esc 取消，顺序与按下前选择集合不变', async () => {
		const { model, result } = mount(50);
		await setViewportHeight();
		model.selectOnly(3);
		model.toggleSelection(7);
		const before = model.items.map((item) => item.id);
		const beforeSelection = [...model.selection];

		const row = result.container.querySelectorAll('.row')[2] as HTMLElement;
		await fireEvent.pointerDown(row, { clientY: 80, button: 0 });
		await fireEvent.pointerMove(window, { clientY: 300 });
		expect(model.isDragging).toBe(true);

		await fireEvent.keyDown(window, { key: 'Escape' });
		expect(model.drag).toBeNull();
		expect(model.items.map((item) => item.id)).toEqual(before);
		expect([...model.selection].sort()).toEqual(beforeSelection.sort());
	});
});
