import { courseById, dependentsOf } from "../data/courses";
import { store } from "../state/store";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .card {
      display: flex; align-items: center; gap: 8px; flex-wrap: wrap;
      border: 1px solid #d0d7de; border-radius: 8px;
      padding: 6px 10px; margin: 4px 0; background: #fff;
      cursor: pointer; transition: background 0.15s, border-color 0.15s;
    }
    .card:hover { background: #f6f8fa; }
    :host(.selected) .card { border-color: #0969da; background: #ddf4ff; }
    :host(.on-critical-path) .card { border-color: #bf8700; box-shadow: 0 0 0 2px #fff8c5; }
    :host(.dimmed) .card { opacity: 0.35; }
    :host(.flash) .card { animation: flash 1.2s ease; }
    @keyframes flash {
      0%, 60% { background: #fff8c5; border-color: #bf8700; }
      100% { background: #ddf4ff; }
    }
    .code { font-weight: 600; color: #0969da; }
    .name { flex: 1; min-width: 120px; }
    .meta { color: #57606a; font-size: 12px; }
    button {
      border: 1px solid #d0d7de; background: #f6f8fa; border-radius: 6px;
      padding: 2px 8px; font-size: 12px; cursor: pointer;
    }
    button:hover { background: #eaeef2; }
    button.active { background: #0969da; color: #fff; border-color: #0969da; }
    button.pinned { background: #bf8700; color: #fff; border-color: #bf8700; }
    .children { margin-left: 24px; border-left: 2px solid #d0d7de; padding-left: 12px; }
    .ref {
      font-size: 12px; color: #57606a; font-style: italic;
      padding: 2px 8px; border: 1px dashed #d0d7de; border-radius: 6px;
    }
  </style>
  <div class="card" part="card">
    <span class="code"></span>
    <span class="name"></span>
    <span class="meta"></span>
    <button class="toggle-prereq" title="展开/收起前置课程"></button>
    <button class="toggle-deps" title="展开/收起后续课程"></button>
    <button class="pin" title="固定到对比面板">📌</button>
  </div>
  <div class="children prereq-children" hidden></div>
  <div class="children dep-children" hidden></div>
`;

export class CourseNode extends HTMLElement {
  static get observedAttributes() {
    return ["course-id", "trail"];
  }

  private unsubscribe: (() => void) | null = null;

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
    this.unsubscribe = store.subscribe(() => this.render());
    this.shadowRoot!.querySelector(".card")!.addEventListener("click", (e) => {
      if ((e.target as HTMLElement).tagName === "BUTTON") return;
      store.select(this.courseId);
    });
    this.shadowRoot!.querySelector(".toggle-prereq")!.addEventListener("click", () => {
      if (this.courseId) store.togglePrereq(this.courseId);
    });
    this.shadowRoot!.querySelector(".toggle-deps")!.addEventListener("click", () => {
      if (this.courseId) store.toggleDependents(this.courseId);
    });
    this.shadowRoot!.querySelector(".pin")!.addEventListener("click", () => {
      if (this.courseId) store.togglePin(this.courseId);
    });
    this.render();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
  }

  attributeChangedCallback() {
    if (this.shadowRoot) this.render();
  }

  get courseId(): string | null {
    return this.getAttribute("course-id");
  }

  /** 祖先链 id 列表，用于防止沿“前置/后续”混合展开时无限递归。 */
  private get trail(): string[] {
    const raw = this.getAttribute("trail");
    return raw ? raw.split(",") : [];
  }

  flash() {
    this.classList.add("flash");
    setTimeout(() => this.classList.remove("flash"), 1300);
  }

  private render() {
    const id = this.courseId;
    const course = id ? courseById.get(id) : undefined;
    if (!id || !course || !this.shadowRoot) return;

    const state = store.snapshot;
    const root = this.shadowRoot;

    root.querySelector(".code")!.textContent = course.code;
    root.querySelector(".name")!.textContent = course.name;
    root.querySelector(".meta")!.textContent =
      `${course.department} · ${course.credits} 学分`;

    const prereqBtn = root.querySelector<HTMLButtonElement>(".toggle-prereq")!;
    const prereqCount = course.prereqIds.length;
    prereqBtn.textContent = `◀ 前置 ${prereqCount}`;
    prereqBtn.disabled = prereqCount === 0;
    prereqBtn.classList.toggle("active", state.expandedPrereq.has(id));

    const deps = dependentsOf(id);
    const depsBtn = root.querySelector<HTMLButtonElement>(".toggle-deps")!;
    depsBtn.textContent = `后续 ${deps.length} ▶`;
    depsBtn.disabled = deps.length === 0;
    depsBtn.classList.toggle("active", state.expandedDependents.has(id));

    const pinBtn = root.querySelector<HTMLButtonElement>(".pin")!;
    pinBtn.classList.toggle("pinned", state.pinnedIds.includes(id));

    this.classList.toggle("selected", state.selectedId === id);
    this.classList.toggle("on-critical-path", store.criticalPath.has(id));
    this.classList.toggle("dimmed", !store.isVisible(id));

    const trail = this.trail;
    const childTrail = [...trail, id].join(",");
    this.renderChildren(
      root.querySelector(".prereq-children")!,
      state.expandedPrereq.has(id) ? course.prereqIds : [],
      trail,
      childTrail,
    );
    this.renderChildren(
      root.querySelector(".dep-children")!,
      state.expandedDependents.has(id) ? deps : [],
      trail,
      childTrail,
    );
  }

  private renderChildren(
    container: Element,
    ids: string[],
    trail: string[],
    childTrail: string,
  ) {
    container.innerHTML = "";
    container.toggleAttribute("hidden", ids.length === 0);
    for (const childId of ids) {
      if (trail.includes(childId)) {
        const ref = document.createElement("span");
        ref.className = "ref";
        const c = courseById.get(childId);
        ref.textContent = `↩ ${c?.code ?? childId}（已在上方展开）`;
        container.appendChild(ref);
        continue;
      }
      const node = document.createElement("course-node") as CourseNode;
      node.setAttribute("course-id", childId);
      node.setAttribute("trail", childTrail);
      container.appendChild(node);
    }
  }
}

customElements.define("course-node", CourseNode);
