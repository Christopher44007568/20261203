import { courseById, dependentsOf } from "../data/courses";

/** 以学分为权重，计算以 target 为终点的最长先修链（关键路径）。 */
export function criticalPrereqPath(targetId: string): string[] {
  const memo = new Map<string, string[]>();
  const visiting = new Set<string>();

  function best(id: string): string[] {
    const hit = memo.get(id);
    if (hit) return hit;
    if (visiting.has(id)) return [id];
    visiting.add(id);
    const course = courseById.get(id);
    let bestTail: string[] = [];
    let bestWeight = -1;
    for (const pre of course?.prereqIds ?? []) {
      const tail = best(pre);
      const weight = tail.reduce((sum, tid) => sum + (courseById.get(tid)?.credits ?? 0), 0);
      if (weight > bestWeight) {
        bestWeight = weight;
        bestTail = tail;
      }
    }
    visiting.delete(id);
    const path = [...bestTail, id];
    memo.set(id, path);
    return path;
  }

  return best(targetId);
}

/** 以学分为权重，计算从 source 出发的最长后续课程链。 */
export function criticalDependentPath(sourceId: string): string[] {
  const memo = new Map<string, string[]>();
  const visiting = new Set<string>();

  function best(id: string): string[] {
    const hit = memo.get(id);
    if (hit) return hit;
    if (visiting.has(id)) return [id];
    visiting.add(id);
    let bestTail: string[] = [];
    let bestWeight = -1;
    for (const dep of dependentsOf(id)) {
      const tail = best(dep);
      const weight = tail.reduce((sum, tid) => sum + (courseById.get(tid)?.credits ?? 0), 0);
      if (weight > bestWeight) {
        bestWeight = weight;
        bestTail = tail;
      }
    }
    visiting.delete(id);
    const path = [id, ...bestTail];
    memo.set(id, path);
    return path;
  }

  return best(sourceId);
}

/** 选中课程的完整关键路径：先修链 + 自身 + 后续链。 */
export function criticalPathThrough(id: string): Set<string> {
  const pre = criticalPrereqPath(id);
  const post = criticalDependentPath(id);
  return new Set([...pre, ...post]);
}

export function totalCredits(ids: Iterable<string>): number {
  let sum = 0;
  for (const id of ids) sum += courseById.get(id)?.credits ?? 0;
  return sum;
}
