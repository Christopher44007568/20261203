<script lang="ts">
	import { onMount } from 'svelte';
	import { computeVirtualWindow } from './virtual';
	import { clampScrollTop, scrollDeltaForPointer } from './auto-scroll';
	import { ROW_HEIGHT, OVERSCAN_ROWS } from './data';
	import type { DragGeometry } from './drag';
	import type { ListItem } from './types';
	import type { ListModel } from './list-store.svelte';

	const { model }: { model: ListModel } = $props();

	let viewport = $state<HTMLDivElement | null>(null);
	let scrollTop = $state(0);
	let viewportHeight = $state(0);
	let pointerClientY = $state(0);
	let rafId = 0;
	let lastFrameTime = 0;

	const items = $derived(model.items);
	const win = $derived(
		computeVirtualWindow({
			count: items.length,
			rowHeight: ROW_HEIGHT,
			scrollTop,
			viewportHeight,
			overscan: OVERSCAN_ROWS
		})
	);
	const visibleRows = $derived(items.slice(win.start, win.end + 1));
	const drag = $derived(model.drag);
	const isDragging = $derived(model.isDragging);

	const indicatorTop = $derived.by(() => {
		if (!drag?.state.active) {
			return -1;
		}
		return drag.state.dropIndex * ROW_HEIGHT;
	});

	function currentGeometry(clientY: number): DragGeometry {
		return {
			clientY,
			viewportRectTop: viewport?.getBoundingClientRect().top ?? 0,
			scrollTop,
			rowHeight: ROW_HEIGHT
		};
	}

	function onPointerDown(event: PointerEvent, index: number): void {
		if (event.button !== 0) {
			return;
		}
		pointerClientY = event.clientY;
		model.beginDrag(index, currentGeometry(event.clientY));
	}

	function onPointerMove(event: PointerEvent): void {
		if (!model.drag) {
			return;
		}
		pointerClientY = event.clientY;
		model.updateDrag(currentGeometry(event.clientY));
	}

	function onPointerUp(): void {
		if (!model.drag) {
			return;
		}
		model.commitDrag();
		stopAutoScroll();
	}

	function onPointerCancel(): void {
		if (!model.drag) {
			return;
		}
		model.cancelDrag();
		stopAutoScroll();
	}

	function onKeyDown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && model.drag) {
			model.cancelDrag();
			stopAutoScroll();
		}
	}

	function frame(timestamp: number): void {
		if (!model.drag || !viewport) {
			stopAutoScroll();
			return;
		}
		if (!lastFrameTime) {
			lastFrameTime = timestamp;
		}
		const deltaSeconds = Math.min(0.05, (timestamp - lastFrameTime) / 1000);
		lastFrameTime = timestamp;
		const rect = viewport.getBoundingClientRect();
		const delta = scrollDeltaForPointer(pointerClientY, rect.top, rect.height, deltaSeconds);
		if (delta !== 0) {
			const maxScrollTop = Math.max(0, viewport.scrollHeight - viewport.clientHeight);
			const next = clampScrollTop(viewport.scrollTop + delta, maxScrollTop);
			viewport.scrollTop = next;
			scrollTop = next;
			model.updateDrag(currentGeometry(pointerClientY));
		}
		rafId = requestAnimationFrame(frame);
	}

	function startAutoScroll(): void {
		if (rafId) {
			return;
		}
		lastFrameTime = 0;
		rafId = requestAnimationFrame(frame);
	}

	function stopAutoScroll(): void {
		if (rafId) {
			cancelAnimationFrame(rafId);
			rafId = 0;
		}
		lastFrameTime = 0;
	}

	function onScroll(event: Event): void {
		const target = event.currentTarget as HTMLDivElement;
		scrollTop = target.scrollTop;
		if (model.drag) {
			model.updateDrag(currentGeometry(pointerClientY));
		}
	}

	$effect(() => {
		if (isDragging) {
			startAutoScroll();
		} else {
			stopAutoScroll();
		};
	});

	onMount(() => {
		viewportHeight = viewport?.clientHeight ?? 0;
		const observer = new ResizeObserver((entries) => {
			viewportHeight = entries[0]?.contentRect.height ?? 0;
		});
		if (viewport) {
			observer.observe(viewport);
		}
		return () => observer.disconnect();
	});

	function rowClass(id: number): string {
		const classes = ['row'];
		if (model.selection.has(id)) {
			classes.push('selected');
		}
		if (model.draggedIds.has(id)) {
			classes.push('dragging');
		}
		return classes.join(' ');
	}
</script>

<svelte:window
	onpointermove={onPointerMove}
	onpointerup={onPointerUp}
	onpointercancel={onPointerCancel}
	onkeydown={onKeyDown}
/>

<div
	class="viewport"
	bind:this={viewport}
	onscroll={onScroll}
	role="listbox"
	aria-multiselectable="true"
	style:touch-action="none"
	class:dragging={isDragging}
>
	<div class="content" style:height={win.contentHeight + 'px'}>
		{#if drag?.state.active}
			<div class="drop-indicator" style:top={indicatorTop + 'px'} aria-hidden="true"></div>
		{/if}
		<div class="rows" style:transform={`translateY(${win.offsetY}px)`}>
			{#each visibleRows as item, i (item.id)}
				{@const absoluteIndex = win.start + i}
				<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
				<div
					class={rowClass(item.id)}
					role="option"
					tabindex={0}
					aria-selected={model.selection.has(item.id)}
					data-id={item.id}
					style:height={ROW_HEIGHT + 'px'}
					onpointerdown={(event) => onPointerDown(event, absoluteIndex)}
				>
					<span class="index">{absoluteIndex + 1}</span>
					<span class="grip" aria-hidden="true">⠿</span>
					<span class="label">{item.label}</span>
				</div>
			{/each}
		</div>
	</div>
</div>
