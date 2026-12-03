import { useCallback, useMemo, useRef, useState } from 'react';
import { FilterSidebar } from './components/FilterSidebar';
import { HelpDialog } from './components/HelpDialog';
import { NoticeBanner } from './components/NoticeBanner';
import { TicketTable } from './components/TicketTable';
import { TICKETS } from './data/tickets';
import { computeFacetCounts, selectVisibleTickets } from './data/selectors';
import { useUrlSyncedPage } from './hooks/useUrlSyncedPage';
import { buildShareUrl } from './url-state/codec';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  STATUS_LABELS,
} from './url-state/schema';
import type { CategoryCode, PriorityCode, StatusCode } from './url-state/types';

type CopyFeedback = '' | '已复制链接' | '复制失败，请手动选择地址栏';

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // 落到传统降级方案
  }
  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

export default function App() {
  const page = useUrlSyncedPage();
  const [helpOpen, setHelpOpen] = useState(false);
  const [copyFeedback, setCopyFeedback] = useState<CopyFeedback>('');
  const copyTimer = useRef<number | null>(null);

  const visibleTickets = useMemo(
    () => selectVisibleTickets(TICKETS, page.state),
    [page.state],
  );
  const facetCounts = useMemo(
    () => computeFacetCounts(TICKETS, page.state),
    [page.state],
  );
  const shareUrl = useMemo(() => buildShareUrl(page.state), [page.state]);

  const showCopyFeedback = useCallback((ok: boolean) => {
    setCopyFeedback(ok ? '已复制链接' : '复制失败，请手动选择地址栏');
    if (copyTimer.current !== null) window.clearTimeout(copyTimer.current);
    copyTimer.current = window.setTimeout(() => setCopyFeedback(''), 2400);
  }, []);

  const handleCopyShare = useCallback(async () => {
    showCopyFeedback(await copyToClipboard(buildShareUrl(page.state)));
  }, [page.state, showCopyFeedback]);

  const handleCopyCleanLink = useCallback(async () => {
    // 加载规范化 / 用户提交后，地址栏始终是当前状态的规范链接。
    showCopyFeedback(await copyToClipboard(window.location.href));
  }, [showCopyFeedback]);

  const activeChips = useMemo(() => {
    const chips: Array<{ field: string; value: string; label: string; onRemove: () => void }> = [];
    if (page.state.query) {
      chips.push({
        field: 'q',
        value: page.state.query,
        label: `关键字：${page.state.query}`,
        onRemove: () => page.setQuery(''),
      });
    }
    for (const code of page.state.statuses) {
      chips.push({
        field: 'status',
        value: code,
        label: STATUS_LABELS[code as StatusCode],
        onRemove: () => page.toggleStatus(code as StatusCode),
      });
    }
    for (const code of page.state.priorities) {
      chips.push({
        field: 'pri',
        value: code,
        label: PRIORITY_LABELS[code as PriorityCode],
        onRemove: () => page.togglePriority(code as PriorityCode),
      });
    }
    for (const code of page.state.categories) {
      chips.push({
        field: 'cat',
        value: code,
        label: CATEGORY_LABELS[code as CategoryCode],
        onRemove: () => page.toggleCategory(code as CategoryCode),
      });
    }
    return chips;
  }, [page]);

  const allVisibleExpanded = visibleTickets.every((ticket) =>
    page.state.expandedIds.includes(ticket.id),
  );

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            <svg viewBox="0 0 32 32" width="28" height="28">
              <rect x="4" y="4" width="24" height="24" rx="6" fill="currentColor" opacity="0.18" />
              <path d="M10 11.5h12M10 16.5h12" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              <path d="M10.5 21.5l2.2 2.2 4.3-4.6" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none" />
            </svg>
          </span>
          <div className="brand-text">
            <h1>工单工作台</h1>
            <p>筛选 · 排序 · 展开状态与 URL 双向同步</p>
          </div>
        </div>
        <div className="header-actions">
          <span className="header-total" data-testid="header-total">
            共 {TICKETS.length} 条工单
          </span>
          <button type="button" className="btn btn-outline" data-action="help" onClick={() => setHelpOpen(true)}>
            参数说明
          </button>
          <button type="button" className="btn btn-primary" data-action="copy-share" onClick={handleCopyShare}>
            复制分享链接
          </button>
        </div>
      </header>

      <NoticeBanner
        notices={page.notices}
        migration={page.migration}
        onDismiss={page.dismissNotice}
        onDismissAll={page.dismissAllNotices}
        onCopyCleanLink={handleCopyCleanLink}
        copyFeedback={copyFeedback === '已复制链接' ? '已复制 ✓' : '复制清理后的链接'}
      />

      <div className="workspace">
        <aside className="sidebar" aria-label="筛选面板">
          <FilterSidebar
            state={page.state}
            counts={facetCounts}
            onQueryChange={page.setQuery}
            onToggleStatus={page.toggleStatus}
            onTogglePriority={page.togglePriority}
            onToggleCategory={page.toggleCategory}
            onReset={page.resetView}
          />
        </aside>

        <main className="content">
          <div className="share-bar">
            <span className="share-bar-label">当前链接</span>
            <code className="share-url" data-testid="share-url" title={shareUrl}>{shareUrl}</code>
            <button type="button" className="btn btn-small btn-outline" data-action="copy-share-bar" onClick={handleCopyShare}>
              复制
            </button>
          </div>

          <div className="toolbar">
            <div className="result-meta" aria-live="polite">
              <span className="result-count" data-testid="result-count">
                显示 {visibleTickets.length} / {TICKETS.length} 条
              </span>
              {activeChips.length > 0 && (
                <span className="active-filter-count">已应用 {activeChips.length} 个筛选条件</span>
              )}
            </div>
            <div className="toolbar-actions">
              <button
                type="button"
                className="btn btn-small btn-ghost"
                data-action="expand-all"
                onClick={() => page.expandAllVisible(visibleTickets.map((ticket) => ticket.id))}
                disabled={visibleTickets.length === 0 || allVisibleExpanded}
              >
                展开全部
              </button>
              <button
                type="button"
                className="btn btn-small btn-ghost"
                data-action="collapse-all"
                onClick={page.collapseAll}
                disabled={page.state.expandedIds.length === 0}
              >
                收起全部
              </button>
              <button type="button" className="btn btn-small btn-outline" data-action="reset-view" onClick={page.resetView}>
                重置视图
              </button>
            </div>
          </div>

          {activeChips.length > 0 && (
            <ul className="active-chips" aria-label="当前生效的筛选条件">
              {activeChips.map((chip) => (
                <li key={`${chip.field}-${chip.value}`} className="active-chip" data-chip-field={chip.field} data-chip-value={chip.value}>
                  <span className="chip-label">{chip.label}</span>
                  <button
                    type="button"
                    className="chip-remove"
                    data-chip-remove={chip.field}
                    aria-label={`移除条件 ${chip.label}`}
                    onClick={chip.onRemove}
                  >
                    ×
                  </button>
                </li>
              ))}
            </ul>
          )}

          <TicketTable
            tickets={visibleTickets}
            state={page.state}
            onSort={page.setSort}
            onToggleExpand={page.toggleExpanded}
            onReset={page.resetView}
          />

          <footer className="sync-footer" data-testid="sync-status">
            <span className="sync-dot" aria-hidden="true" />
            URL 协议 v2 · 状态已双向同步 · 离散操作写入历史，输入与链接清洗使用 replace，前进 / 后退仅读取 URL
          </footer>
        </main>
      </div>

      <HelpDialog open={helpOpen} onClose={() => setHelpOpen(false)} />

      <div className={`copy-toast${copyFeedback ? ' is-visible' : ''}`} role="status" aria-live="polite" data-testid="copy-toast">
        {copyFeedback}
      </div>
    </div>
  );
}
