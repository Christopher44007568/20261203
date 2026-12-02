<script lang="ts">
	import VirtualList from './lib/VirtualList.svelte';
	import { ListModel } from './lib/list-store.svelte';
	import { generateItems, TOTAL_RECORDS } from './lib/data';

	const model = new ListModel(generateItems(TOTAL_RECORDS));

	function onRowClick(event: MouseEvent): void {
		const target = (event.target as HTMLElement).closest('.row') as HTMLElement | null;
		if (!target || model.isDragging) {
			return;
		}
		const id = Number(target.dataset.id);
		if (event.metaKey || event.ctrlKey) {
			model.toggleSelection(id);
		} else if (event.shiftKey) {
			model.selectRangeTo(id);
		} else {
			model.selectOnly(id);
		}
	}
</script>

<main class="app">
	<header class="toolbar">
		<h1>十万级虚拟列表拖拽排序</h1>
		<div class="actions">
			<span class="count">共 {model.items.length.toLocaleString()} 条</span>
			<span class="count">已选 {model.selectedCount.toLocaleString()} 条</span>
			<button type="button" onclick={() => model.selectAll()}>全选</button>
			<button type="button" onclick={() => model.clearSelection()}>清空选择</button>
			<button type="button" onclick={() => model.undo()} disabled={!model.canUndo}>
				撤销
			</button>
		</div>
		<p class="hint">
			单击选择 · Ctrl/⌘ 单击多选 · Shift 单击区间 · 按住行拖动排序 · Esc 取消拖拽
		</p>
	</header>
	<div onclick={onRowClick} role="presentation">
		<VirtualList {model} />
	</div>
</main>
