/**
 * 纯逻辑选择集合，不依赖任何框架 API，便于单测。
 * 内部用 Set 保存 id；anchorId 用于 Shift 区间选择。
 */
export class SelectionModel {
	private ids = new Set<number>();
	private anchorId: number | null = null;

	/** id -> 当前顺序下标的映射，区间选择时按顺序展开 */
	constructor(private readonly idToIndex: (id: number) => number) {}

	get size(): number {
		return this.ids.size;
	}

	has(id: number): boolean {
		return this.ids.has(id);
	}

	values(): readonly number[] {
		return [...this.ids];
	}
	snapshot(): ReadonlySet<number> {
		return new Set(this.ids);
	}

	clear(): void {
		this.ids.clear();
		this.anchorId = null;
	}

	/** 单击：仅选中该条目，锚点更新为该条目 */
	selectOnly(id: number): void {
		this.ids.clear();
		this.ids.add(id);
		this.anchorId = id;
	}

	/** Ctrl/Cmd 单击：在当前集合上切换该条目，锚点更新为该条目 */
	toggle(id: number): void {
		if (this.ids.has(id)) {
			this.ids.delete(id);
		} else {
			this.ids.add(id);
		}
		this.anchorId = id;
	}

	/** Shift 单击：选中从锚点到目标之间的全部条目；无锚点时退化为单选 */
	selectRange(id: number, orderedIds: readonly number[]): void {
		if (this.anchorId === null) {
			this.selectOnly(id);
			return;
		}
		const from = this.idToIndex(this.anchorId);
		const to = this.idToIndex(id);
		const lo = Math.min(from, to);
		const hi = Math.max(from, to);
		for (let i = lo; i <= hi; i++) {
			this.ids.add(orderedIds[i]);
		}
	}

	/** 用快照整体替换（拖拽取消后恢复原集合） */
	restore(snapshot: ReadonlySet<number>): void {
		this.ids = new Set(snapshot);
		this.anchorId = this.ids.size > 0 ? (this.ids.values().next().value ?? null) : null;
	}

	selectAll(orderedIds: readonly number[]): void {
		this.ids = new Set(orderedIds);
		this.anchorId = orderedIds[0] ?? null;
	}
}
