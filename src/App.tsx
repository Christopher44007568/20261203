import { useState } from 'react';
import { DetailPanel } from './components/DetailPanel';
import { TreeGrid } from './components/TreeGrid';
import { ROW_HEIGHT } from './tree/logic';
import { useArchiveExplorer } from './tree/useArchiveExplorer';

interface VirtualStats {
  first: number;
  last: number;
  rendered: number;
  total: number;
}

export default function App() {
  const explorer = useArchiveExplorer();
  const [virtualStats, setVirtualStats] = useState<VirtualStats | null>(null);
  const { dataset, view, live, migrationNotice } = explorer;

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-title-block">
          <div className="app-logo" aria-hidden="true">档</div>
          <div>
            <h1>档案层级检索 TreeGrid</h1>
            <p>卷宗 · 案卷 · 文件 三级展开 ｜ 关键字过滤保留祖先路径 ｜ 十万节点虚拟滚动</p>
          </div>
        </div>
        <div className="header-chips" aria-label="数据集规模">
          <span className="header-chip">卷宗 <strong>{dataset.totals.volume}</strong></span>
          <span className="header-chip">案卷 <strong>{dataset.totals.case.toLocaleString('zh-CN')}</strong></span>
          <span className="header-chip">文件 <strong>{dataset.totals.document.toLocaleString('zh-CN')}</strong></span>
          <span className="header-chip header-chip-total">合计 <strong>{dataset.totalNodes.toLocaleString('zh-CN')}</strong> 节点</span>
        </div>
      </header>

      <section className="toolbar" aria-label="关键字检索与视图操作">
        <div className="search-box">
          <svg className="search-icon" width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
            <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" />
            <path d="M11 11l3 3" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
          </svg>
          <input
            type="search"
            className="search-input"
            value={explorer.query}
            onChange={(event) => explorer.updateQuery(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && explorer.query) {
                event.stopPropagation();
                explorer.updateQuery('');
              }
            }}
            placeholder="搜索题名 / 档号 / 形成单位 / 密级… 多个关键字以空格分隔（如：龙井 技艺）"
            aria-label="按关键字过滤档案节点，空格分隔多个关键字"
            autoComplete="off"
            spellCheck={false}
          />
          {explorer.query && (
            <button
              type="button"
              className="search-clear"
              onClick={() => explorer.updateQuery('')}
              aria-label="清除关键字"
              title="清除关键字（Esc）"
            >
              ×
            </button>
          )}
        </div>
        <div className="toolbar-actions">
          <button type="button" className="btn" onClick={explorer.expandAll}>展开全部</button>
          <button type="button" className="btn" onClick={explorer.collapseAll}>全部折叠</button>
          <button type="button" className="btn btn-primary" onClick={explorer.resetView}>重置视图</button>
        </div>
      </section>

      <div
        className={`status-bar${migrationNotice ? ' is-migration' : ''}`}
        role="status"
        aria-live="polite"
        aria-atomic="false"
      >
        <span className="status-dot" aria-hidden="true" />
        <span key={live.seq} className="status-text">
          {live.text || '就绪：点击树表区域后，可用 ↑ ↓ 移动、→ ← 展开折叠、Home / End / PgUp / PgDn 滚动、Enter 选择'}
        </span>
        <span className="status-counts">
          {view.isFiltering
            ? `命中 ${view.matchCount.toLocaleString('zh-CN')} ｜ 路径保留 ${view.keptCount.toLocaleString('zh-CN')} ｜ 结果行 ${view.rows.length.toLocaleString('zh-CN')}`
            : `当前可见行 ${view.rows.length.toLocaleString('zh-CN')} ｜ 全量节点 ${dataset.totalNodes.toLocaleString('zh-CN')}`}
        </span>
      </div>

      <main className="app-main">
        <section className="grid-card" aria-label="档案层级树表">
          <TreeGrid
            rows={view.rows}
            focusedId={explorer.focusedId}
            selectedId={explorer.selectedId}
            terms={view.terms}
            isFiltering={view.isFiltering}
            viewportHeight={explorer.viewportHeight}
            scrollApiRef={explorer.scrollApiRef}
            onKeyDown={explorer.handleKeyDown}
            onRowClick={explorer.handleRowClick}
            onChevronClick={explorer.toggleBranch}
            onViewportResize={explorer.handleViewportResize}
            onVirtualStats={setVirtualStats}
          />
          <footer className="grid-footer">
            <span>
              虚拟窗口：第 {virtualStats ? virtualStats.first + 1 : 1}–{virtualStats ? virtualStats.last : 1} 行
              {virtualStats ? ` / 共 ${virtualStats.total.toLocaleString('zh-CN')} 行` : ''}
            </span>
            <span className="grid-footer-rendered">
              实际挂载行元素：{virtualStats?.rendered ?? '—'}
            </span>
            <span className="grid-footer-hint">
              行高 {ROW_HEIGHT}px · 仅渲染可视项与 overscan 缓冲
            </span>
          </footer>
        </section>
        <DetailPanel
          selectedRecord={explorer.selectedRecord}
          totalNodes={dataset.totalNodes}
        />
      </main>
    </div>
  );
}
