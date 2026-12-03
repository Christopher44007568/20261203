import { courseById } from "../data/courses";
import { criticalPathThrough } from "./graph";

export interface FilterState {
  keyword: string;
  department: string;
}

export interface ExplorerState {
  selectedId: string | null;
  expandedPrereq: Set<string>;
  expandedDependents: Set<string>;
  pinnedIds: string[];
  filter: FilterState;
  showCriticalPath: boolean;
}

type Listener = () => void;

class CourseStore {
  private state: ExplorerState = {
    selectedId: null,
    expandedPrereq: new Set(),
    expandedDependents: new Set(),
    pinnedIds: [],
    filter: { keyword: "", department: "" },
    showCriticalPath: false,
  };

  private listeners = new Set<Listener>();
  /** 应用过滤前记住的焦点课程，清除过滤后恢复。 */
  private focusBeforeFilter: string | null = null;
  /** 清除过滤后待恢复焦点的课程 id，组件渲染后消费。 */
  pendingFocusId: string | null = null;

  subscribe(fn: Listener): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    for (const fn of this.listeners) fn();
  }

  get snapshot(): ExplorerState {
    return this.state;
  }

  get criticalPath(): Set<string> {
    if (!this.state.showCriticalPath || !this.state.selectedId) return new Set();
    return criticalPathThrough(this.state.selectedId);
  }

  select(id: string | null) {
    this.state.selectedId = id;
    this.emit();
  }

  togglePrereq(id: string) {
    this.toggle(this.state.expandedPrereq, id);
  }

  toggleDependents(id: string) {
    this.toggle(this.state.expandedDependents, id);
  }

  private toggle(set: Set<string>, id: string) {
    if (set.has(id)) set.delete(id);
    else set.add(id);
    this.emit();
  }

  togglePin(id: string) {
    const pins = this.state.pinnedIds;
    const idx = pins.indexOf(id);
    if (idx >= 0) pins.splice(idx, 1);
    else pins.push(id);
    this.emit();
  }

  toggleCriticalPath() {
    this.state.showCriticalPath = !this.state.showCriticalPath;
    this.emit();
  }

  setFilter(patch: Partial<FilterState>) {
    const wasActive = this.isFilterActive();
    this.state.filter = { ...this.state.filter, ...patch };
    const nowActive = this.isFilterActive();
    if (!wasActive && nowActive) {
      this.focusBeforeFilter = this.state.selectedId ?? this.focusBeforeFilter;
    }
    if (wasActive && !nowActive && this.focusBeforeFilter) {
      this.pendingFocusId = this.focusBeforeFilter;
      this.state.selectedId = this.focusBeforeFilter;
      this.focusBeforeFilter = null;
    }
    this.emit();
  }

  clearFilter() {
    this.setFilter({ keyword: "", department: "" });
  }

  isFilterActive(): boolean {
    const f = this.state.filter;
    return f.keyword.trim() !== "" || f.department !== "";
  }

  /** 过滤生效时课程是否可见：自身匹配，或其先修/后续链上存在匹配课程。 */
  isVisible(id: string): boolean {
    if (!this.isFilterActive()) return true;
    if (this.matches(id)) return true;
    const seen = new Set<string>([id]);
    const queue = [id];
    while (queue.length > 0) {
      const cur = queue.pop()!;
      const course = courseById.get(cur);
      if (!course) continue;
      const neighbors = [
        ...course.prereqIds,
        ...this.dependents(cur),
      ];
      for (const n of neighbors) {
        if (seen.has(n)) continue;
        if (this.matches(n)) return true;
        seen.add(n);
        queue.push(n);
      }
    }
    return false;
  }

  private dependents(id: string): string[] {
    const out: string[] = [];
    for (const c of courseById.values()) {
      if (c.prereqIds.includes(id)) out.push(c.id);
    }
    return out;
  }

  matches(id: string): boolean {
    const course = courseById.get(id);
    if (!course) return false;
    const { keyword, department } = this.state.filter;
    if (department && course.department !== department) return false;
    const kw = keyword.trim().toLowerCase();
    if (kw) {
      const hay = `${course.code} ${course.name}`.toLowerCase();
      if (!hay.includes(kw)) return false;
    }
    return true;
  }
}

export const store = new CourseStore();
