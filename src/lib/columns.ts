/**
 * 列顺序模型。
 *
 * 列重排只操作「展示顺序数组」，差异模型始终以列键（columnKey）索引，
 * 所以重排既不改变差异身份，也不改变差异在导航列表中的索引。
 */

/** 把 key 从当前位置移除并移动到 targetKey 之前/之后。 */
export function reorderColumns(
  order: readonly string[],
  fromKey: string,
  targetKey: string,
  placement: 'before' | 'after' = 'before',
): string[] {
  if (fromKey === targetKey || !order.includes(fromKey) || !order.includes(targetKey)) {
    return [...order];
  }
  const next = order.filter((key) => key !== fromKey);
  const targetIndex = next.indexOf(targetKey);
  const insertAt = placement === 'before' ? targetIndex : targetIndex + 1;
  next.splice(insertAt, 0, fromKey);
  return next;
}

/** 相对移动一列（-1 左移 / +1 右移），到达边界时保持不变。 */
export function moveColumn(order: readonly string[], key: string, direction: -1 | 1): string[] {
  const index = order.indexOf(key);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= order.length) return [...order];
  const next = [...order];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

/** 恢复规范列顺序（仅保留仍存在的列键，并追加未知键以防丢失）。 */
export function resetColumnOrder(current: readonly string[], canonical: readonly string[]): string[] {
  const canonicalSet = new Set(canonical);
  const extras = current.filter((key) => !canonicalSet.has(key));
  return [...canonical, ...extras];
}

/** 根据拖拽指针在目标表头中的位置决定插入到目标列前还是后。 */
export function placementFromPointer(
  rect: { left: number; width: number },
  clientX: number,
): 'before' | 'after' {
  return clientX - rect.left < rect.width / 2 ? 'before' : 'after';
}
