export interface ListItem {
	readonly id: number;
	readonly label: string;
}

/**
 * 一次拖拽会话的不可变状态快照。
 * 指针移动时只替换该对象，不修改原始列表与选择集合。
 */
export interface DragState {
	/** 被拖动条目的稳定 id（多选时保持按下瞬间的顺序） */
	readonly draggedIds: readonly number[];
	/** 被拖动条目在当前列表中的下标（按下瞬间计算，按升序排列） */
	readonly draggedIndices: Int32Array;
	/**
	 * 前缀和：prefixNonDragged[i] = 下标 i 之前未被拖动的条目数。
	 * 用于把“过滤后的插入位置” O(log n) 映射回完整列表的边界下标。
	 */
	readonly prefixNonDragged: Int32Array;
	/** 拖动开始时的选择集合快照，取消时原样恢复 */
	readonly selectionAtStart: ReadonlySet<number>;
	/** 拖动开始时的列表顺序快照，取消时原样恢复 */
	readonly orderAtStart: readonly ListItem[];
	/** 当前指针在完整列表中的候选边界下标（0..n） */
	readonly dropIndex: number;
	/** 指针是否已越过拖动阈值，真正进入拖动态 */
	readonly active: boolean;
}

export interface ReorderResult {
	readonly items: ListItem[];
	/** 提交后被拖动条目在新列表中的起始下标 */
	readonly insertedAt: number;
}
