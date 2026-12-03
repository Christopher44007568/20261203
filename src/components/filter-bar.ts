import { COURSES } from "../data/courses";
import { store } from "../state/store";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .bar {
      display: flex; gap: 8px; align-items: center; flex-wrap: wrap;
      padding: 10px; background: #f6f8fa; border: 1px solid #d0d7de;
      border-radius: 8px;
    }
    input, select {
      padding: 6px 10px; border: 1px solid #d0d7de; border-radius: 6px;
      font-size: 14px;
    }
    input { width: 200px; }
    button {
      padding: 6px 12px; border: 1px solid #d0d7de; border-radius: 6px;
      background: #fff; cursor: pointer; font-size: 14px;
    }
    button:hover { background: #eaeef2; }
    button.active { background: #bf8700; color: #fff; border-color: #bf8700; }
    .hint { font-size: 12px; color: #57606a; }
  </style>
  <div class="bar">
    <input type="search" placeholder="搜索课程代码 / 名称…" />
    <select>
      <option value="">全部院系</option>
    </select>
    <button class="clear">清除过滤</button>
    <button class="critical">关键路径</button>
    <span class="hint"></span>
  </div>
`;

export class FilterBar extends HTMLElement {
  private unsubscribe: (() => void) | null = null;

  connectedCallback() {
    if (!this.shadowRoot) {
      this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
      const select = this.shadowRoot!.querySelector("select")!;
      const departments = [...new Set(COURSES.map((c) => c.department))];
      for (const d of departments) {
        const opt = document.createElement("option");
        opt.value = d;
        opt.textContent = d;
        select.appendChild(opt);
      }
    }
    const input = this.shadowRoot!.querySelector("input")!;
    const select = this.shadowRoot!.querySelector("select")!;
    input.addEventListener("input", () => store.setFilter({ keyword: input.value }));
    select.addEventListener("change", () => store.setFilter({ department: select.value }));
    this.shadowRoot!.querySelector(".clear")!.addEventListener("click", () => {
      input.value = "";
      select.value = "";
      store.clearFilter();
    });
    this.shadowRoot!.querySelector(".critical")!.addEventListener("click", () => {
      store.toggleCriticalPath();
    });
    this.unsubscribe = store.subscribe(() => this.render());
    this.render();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
  }

  private render() {
    if (!this.shadowRoot) return;
    const state = store.snapshot;
    this.shadowRoot.querySelector(".critical")!.classList.toggle("active", state.showCriticalPath);
    const hint = this.shadowRoot.querySelector(".hint")!;
    if (store.isFilterActive()) {
      const count = COURSES.filter((c) => store.matches(c.id)).length;
      hint.textContent = `过滤中：匹配 ${count} 门课程（清除后焦点回到原课程）`;
    } else if (state.showCriticalPath && state.selectedId) {
      hint.textContent = "高亮显示选中课程的最长先修链与后续链";
    } else {
      hint.textContent = "";
    }
  }
}

customElements.define("filter-bar", FilterBar);
