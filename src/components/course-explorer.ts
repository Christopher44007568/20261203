import { COURSES, dependentsOf } from "../data/courses";
import { store } from "../state/store";
import "./course-node";
import "./filter-bar";
import "./pin-board";
import type { CourseNode } from "./course-node";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; font-family: system-ui, sans-serif; max-width: 960px; margin: 0 auto; padding: 16px; }
    h1 { font-size: 20px; }
    .layout { display: grid; grid-template-columns: 1fr; gap: 12px; }
    .tree { border: 1px solid #d0d7de; border-radius: 8px; padding: 10px; }
    .tree h2 { font-size: 14px; color: #57606a; margin: 0 0 8px; }
    @media (min-width: 800px) {
      .layout { grid-template-columns: 2fr 1fr; }
    }
  </style>
  <h1>课程先修关系树浏览器</h1>
  <filter-bar></filter-bar>
  <div class="layout">
    <div class="tree">
      <h2>先修关系树（◀ 前置 / 后续 ▶ 可双向展开）</h2>
      <div class="roots"></div>
    </div>
    <pin-board></pin-board>
  </div>
`;

export class CourseExplorer extends HTMLElement {
  private unsubscribe: (() => void) | null = null;

  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
      const roots = this.shadowRoot!.querySelector(".roots")!;
      for (const c of COURSES.filter((c) => c.prereqIds.length === 0)) {
        const node = document.createElement("course-node");
        node.setAttribute("course-id", c.id);
        roots.appendChild(node);
      }
    }
    this.unsubscribe = store.subscribe(() => this.restoreFocus());
    this.restoreFocus();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
  }

  /** 清除过滤后：展开通往原焦点课程的链路，滚动定位并高亮。 */
  private restoreFocus() {
    const targetId = store.pendingFocusId;
    if (!targetId) return;
    store.pendingFocusId = null;
    this.expandPathTo(targetId);
    requestAnimationFrame(() => {
      const node = this.findNode(targetId);
      if (node) {
        node.scrollIntoView({ behavior: "smooth", block: "center" });
        node.flash();
      }
    });
  }

  /** 沿后续关系从根课程 BFS，展开通向 target 的每一层。 */
  private expandPathTo(targetId: string) {
    const roots = COURSES.filter((c) => c.prereqIds.length === 0).map((c) => c.id);
    const prev = new Map<string, string | null>();
    const queue = [...roots];
    for (const r of roots) prev.set(r, null);
    while (queue.length > 0 && !prev.has(targetId)) {
      const cur = queue.shift()!;
      for (const next of dependentsOf(cur)) {
        if (!prev.has(next)) {
          prev.set(next, cur);
          queue.push(next);
        }
      }
    }
    if (!prev.has(targetId)) return;
    let cur: string | null = prev.get(targetId)!;
    while (cur) {
      store.snapshot.expandedDependents.add(cur);
      cur = prev.get(cur) ?? null;
    }
  }

  private findNode(courseId: string): CourseNode | null {
    for (const node of this.shadowRoot!.querySelectorAll<CourseNode>("course-node")) {
      const hit = this.findInNode(node, courseId);
      if (hit) return hit;
    }
    return null;
  }

  private findInNode(node: CourseNode, courseId: string): CourseNode | null {
    if (node.courseId === courseId) return node;
    const shadow = node.shadowRoot;
    if (!shadow) return null;
    for (const child of shadow.querySelectorAll<CourseNode>("course-node")) {
      const hit = this.findInNode(child, courseId);
      if (hit) return hit;
    }
    return null;
  }
}

customElements.define("course-explorer", CourseExplorer);
