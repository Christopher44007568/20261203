import type { ListItem } from './types';

/** 生成 count 条稳定 id 的示例记录 */
export function generateItems(count: number): ListItem[] {
	const items = new Array<ListItem>(count);
	for (let i = 0; i < count; i++) {
		items[i] = { id: i + 1, label: `条目 #${String(i + 1).padStart(6, '0')}` };
	}
	return items;
}

export const TOTAL_RECORDS = 100_000;
export const ROW_HEIGHT = 36;
export const OVERSCAN_ROWS = 6;
