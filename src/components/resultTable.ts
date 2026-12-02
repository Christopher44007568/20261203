import type { DatasetMeta, ResultRow } from '../facets/types';

export class ResultTableElement extends HTMLElement {
  render(meta: DatasetMeta, rows: ResultRow[], total: number): void {
    const headCells = meta.facets
      .map((facet) => `<th>${facet.title}</th>`)
      .join('');

    const bodyRows = rows
      .map((row) => {
        const cells = meta.facets
          .map((facet) => `<td>${String(row[facet.key])}</td>`)
          .join('');
        return `<tr><td class="row-id">#${row.id}</td><td class="row-name">${row.name}</td>${cells}</tr>`;
      })
      .join('');

    this.innerHTML = `
      <section class="result-panel">
        <header class="result-head">
          <h3>结果预览（前 ${rows.length} 条 / 共 ${total.toLocaleString()} 条命中）</h3>
        </header>
        <div class="table-wrap">
          <table>
            <thead><tr><th>ID</th><th>名称</th>${headCells}</tr></thead>
            <tbody>${bodyRows || '<tr><td colspan="9" class="empty">没有匹配记录</td></tr>'}</tbody>
          </table>
        </div>
      </section>`;
  }
}
