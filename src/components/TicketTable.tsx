import { Fragment } from 'react';
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  SORT_KEY_LABELS,
  STATUS_LABELS,
} from '../url-state/schema';
import type { PageState, SortKey } from '../url-state/types';
import type { Ticket } from '../data/tickets';

interface TicketTableProps {
  tickets: Ticket[];
  state: PageState;
  onSort: (key: SortKey) => void;
  onToggleExpand: (id: string) => void;
  onReset: () => void;
}

const DATE_FORMATTER = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

function formatTime(timestamp: number): string {
  return DATE_FORMATTER.format(new Date(timestamp)).replace(/\//g, '-');
}

function SortHeader({
  sortKey,
  state,
  onSort,
  align = 'left',
}: {
  sortKey: SortKey;
  state: PageState;
  onSort: (key: SortKey) => void;
  align?: 'left' | 'right';
}) {
  const active = state.sortKey === sortKey;
  const ariaSort = active ? (state.sortDir === 'asc' ? 'ascending' : 'descending') : 'none';
  return (
    <th className={`col-${sortKey}`} aria-sort={ariaSort} data-sort-key={sortKey}>
      <button
        type="button"
        className={`sort-header${active ? ' is-active' : ''}`}
        style={{ textAlign: align }}
        onClick={() => onSort(sortKey)}
        aria-label={`按${SORT_KEY_LABELS[sortKey]}排序${active ? `，当前${state.sortDir === 'asc' ? '升序' : '降序'}，点击切换方向` : ''}`}
      >
        <span>{SORT_KEY_LABELS[sortKey]}</span>
        <span className={`sort-arrow${active ? ` is-${state.sortDir}` : ''}`} aria-hidden="true">
          {active ? (state.sortDir === 'asc' ? '↑' : '↓') : '↕'}
        </span>
      </button>
    </th>
  );
}

function TicketDetail({ ticket }: { ticket: Ticket }) {
  return (
    <div className="ticket-detail" id={`detail-${ticket.id}`}>
      <div className="detail-grid">
        <div className="detail-description">
          <h4>问题描述</h4>
          <p>{ticket.description}</p>
          <dl className="detail-meta">
            <div><dt>负责人</dt><dd>{ticket.assignee}</dd></div>
            <div><dt>创建时间</dt><dd>{formatTime(ticket.createdAt)}</dd></div>
            <div><dt>最近更新</dt><dd>{formatTime(ticket.updatedAt)}</dd></div>
            <div><dt>工单编号</dt><dd><code>{ticket.id}</code></dd></div>
          </dl>
        </div>
        <div className="detail-activity">
          <h4>处理动态</h4>
          <ol className="timeline">
            {ticket.activity.map((entry, index) => (
              <li key={`${ticket.id}-activity-${index}`} className="timeline-item">
                <span className="timeline-dot" aria-hidden="true" />
                <div className="timeline-body">
                  <p className="timeline-text">{entry.text}</p>
                  <p className="timeline-meta">
                    <span>{entry.actor}</span>
                    <time dateTime={new Date(entry.at).toISOString()}>{formatTime(entry.at)}</time>
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </div>
  );
}

export function TicketTable({ tickets, state, onSort, onToggleExpand, onReset }: TicketTableProps) {
  const expandedSet = new Set(state.expandedIds);

  if (tickets.length === 0) {
    return (
      <div className="empty-state" data-testid="empty-state">
        <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden="true">
          <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="3" opacity="0.35" />
          <path d="M22 32h20M32 22v20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
        </svg>
        <h3>没有符合条件的工单</h3>
        <p>当前筛选 / 排序条件下没有结果，可以清除筛选后重试。</p>
        <button type="button" className="btn btn-primary" data-action="empty-reset" onClick={onReset}>
          清除全部筛选与排序
        </button>
      </div>
    );
  }

  return (
    <div className="table-scroll">
      <table className="ticket-table" aria-label="工单列表">
        <thead>
          <tr>
            <th className="col-expand" aria-label="展开详情" />
            <SortHeader sortKey="id" state={state} onSort={onSort} />
            <SortHeader sortKey="title" state={state} onSort={onSort} />
            <th className="col-category">分类</th>
            <th className="col-status">状态</th>
            <SortHeader sortKey="priority" state={state} onSort={onSort} />
            <th className="col-assignee">负责人</th>
            <SortHeader sortKey="created_at" state={state} onSort={onSort} />
            <SortHeader sortKey="updated_at" state={state} onSort={onSort} />
          </tr>
        </thead>
        <tbody>
          {tickets.map((ticket) => {
            const expanded = expandedSet.has(ticket.id);
            return (
              <Fragment key={ticket.id}>
              <tr className={`ticket-row${expanded ? ' is-expanded' : ''}`} data-ticket-id={ticket.id}>
                <td className="col-expand">
                  <button
                    type="button"
                    className="expand-toggle"
                    data-ticket-id={ticket.id}
                    aria-expanded={expanded}
                    aria-controls={`detail-${ticket.id}`}
                    aria-label={`${expanded ? '收起' : '展开'}工单 ${ticket.id} 详情`}
                    onClick={() => onToggleExpand(ticket.id)}
                  >
                    <svg viewBox="0 0 20 20" width="14" height="14" aria-hidden="true">
                      <path
                        fill="currentColor"
                        d="M5.5 7.5 10 12l4.5-4.5"
                        stroke="currentColor"
                        strokeWidth="1.8"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>
                </td>
                <td className="col-id"><code className="ticket-id">{ticket.id}</code></td>
                <td className="col-title">
                  <button
                    type="button"
                    className="ticket-title-link"
                    onClick={() => onToggleExpand(ticket.id)}
                    aria-expanded={expanded}
                    aria-controls={`detail-${ticket.id}`}
                  >
                    {ticket.title}
                  </button>
                </td>
                <td className="col-category">
                  <span className={`tag tag-cat tag-cat-${ticket.category}`}>{CATEGORY_LABELS[ticket.category]}</span>
                </td>
                <td className="col-status">
                  <span className={`tag tag-status tag-status-${ticket.status}`}>
                    <span className="tag-dot" aria-hidden="true" />
                    {STATUS_LABELS[ticket.status]}
                  </span>
                </td>
                <td className="col-priority">
                  <span className={`tag tag-pri tag-pri-${ticket.priority}`}>{PRIORITY_LABELS[ticket.priority]}</span>
                </td>
                <td className="col-assignee">{ticket.assignee}</td>
                <td className="col-created time-cell">{formatTime(ticket.createdAt)}</td>
                <td className="col-updated time-cell">{formatTime(ticket.updatedAt)}</td>
              </tr>
              {expanded && (
                <tr className="detail-row" data-detail-for={ticket.id}>
                  <td colSpan={9}>
                    <TicketDetail ticket={ticket} />
                  </td>
                </tr>
              )}
              </Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
