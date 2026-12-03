import { courseById } from "../data/courses";
import { store } from "../state/store";
import { totalCredits } from "../state/graph";

const template = document.createElement("template");
template.innerHTML = `
  <style>
    :host { display: block; font-family: system-ui, sans-serif; }
    .board { border: 1px solid #d0d7de; border-radius: 8px; padding: 10px; background: #fffdf5; }
    h3 { margin: 0 0 8px; font-size: 14px; color: #57606a; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #eaeef2; }
    th { color: #57606a; font-weight: 600; }
    tr { cursor: pointer; }
    tr:hover { background: #fff8c5; }
    .empty { color: #57606a; font-size: 13px; }
    .unpin { border: none; background: none; cursor: pointer; }
  </style>
  <div class="board">
    <h3>📌 固定对比（点击行定位课程）</h3>
    <div class="content"></div>
  </div>
`;

export class PinBoard extends HTMLElement {
  private unsubscribe: (() => void) | null = null;

  connectedCallback() {
    if (!this.shadowRoot) this.attachShadow({ mode: "open" }).appendChild(template.content.cloneNode(true));
    this.unsubscribe = store.subscribe(() => this.render());
    this.render();
  }

  disconnectedCallback() {
    this.unsubscribe?.();
  }

  private render() {
    const content = this.shadowRoot?.querySelector(".content");
    if (!content) return;
    const pins = store.snapshot.pinnedIds;
    if (pins.length === 0) {
      content.innerHTML = `<p class="empty">尚未固定课程。点击课程卡片上的 📌 固定到此对比。</p>`;
      return;
    }
    const rows = pins
      .map((id) => {
        const c = courseById.get(id);
        if (!c) return "";
        const prereqNames = c.prereqIds
          .map((p) => courseById.get(p)?.code ?? p)
          .join(", ") || "—";
        return `<tr data-id="${id}">
          <td>${c.code}</td><td>${c.name}</td><td>${c.department}</td>
          <td>${c.credits}</td><td>${prereqNames}</td>
          <td><button class="unpin" data-id="${id}" title="取消固定">✕</button></td>
        </tr>`;
      })
      .join("");
    content.innerHTML = `
      <table>
        <thead><tr><th>代码</th><th>名称</th><th>院系</th><th>学分</th><th>直接前置</th><th></th></tr></thead>
        <tbody>${rows}</tbody>
        <tfoot><tr><td colspan="3">合计</td><td>${totalCredits(pins)}</td><td colspan="2"></td></tr></tfoot>
      </table>`;
    content.querySelectorAll("tr[data-id]").forEach((tr) => {
      tr.addEventListener("click", (e) => {
        if ((e.target as HTMLElement).classList.contains("unpin")) return;
        store.select((tr as HTMLElement).dataset.id!);
      });
    });
    content.querySelectorAll(".unpin").forEach((btn) => {
      btn.addEventListener("click", () => store.togglePin((btn as HTMLElement).dataset.id!));
    });
  }
}

customElements.define("pin-board", PinBoard);
