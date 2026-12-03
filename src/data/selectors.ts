import {
  CATEGORY_ORDER,
  PRIORITY_ORDER,
  STATUS_ORDER,
} from '../url-state/schema';
import type { PageState } from '../url-state/types';
import type { Ticket } from './tickets';

export const PRIORITY_WEIGHT: Record<Ticket['priority'], number> = {
  low: 1,
  normal: 2,
  high: 3,
  urgent: 4,
};

function matchesQuery(ticket: Ticket, query: string): boolean {
  if (!query) return true;
  const needle = query.toLowerCase();
  return (
    ticket.title.toLowerCase().includes(needle) ||
    ticket.description.toLowerCase().includes(needle) ||
    ticket.id.toLowerCase().includes(needle) ||
    ticket.assignee.toLowerCase().includes(needle) ||
    ticket.activity.some((entry) => entry.text.toLowerCase().includes(needle))
  );
}

/** 应用全部筛选条件（关键字 + 三个多选维度）。 */
export function filterTickets(tickets: readonly Ticket[], state: PageState): Ticket[] {
  return tickets.filter((ticket) => {
    if (!matchesQuery(ticket, state.query)) return false;
    if (state.statuses.length > 0 && !state.statuses.includes(ticket.status)) return false;
    if (state.priorities.length > 0 && !state.priorities.includes(ticket.priority)) return false;
    if (state.categories.length > 0 && !state.categories.includes(ticket.category)) return false;
    return true;
  });
}

/** 按 URL 中的排序字段与方向排序；id 按数字部分比较。 */
export function sortTickets(tickets: readonly Ticket[], state: PageState): Ticket[] {
  const direction = state.sortDir === 'asc' ? 1 : -1;
  const sorted = [...tickets].sort((a, b) => {
    let comparison = 0;
    switch (state.sortKey) {
      case 'created_at':
        comparison = a.createdAt - b.createdAt;
        break;
      case 'updated_at':
        comparison = a.updatedAt - b.updatedAt;
        break;
      case 'priority':
        comparison = PRIORITY_WEIGHT[a.priority] - PRIORITY_WEIGHT[b.priority];
        break;
      case 'title':
        comparison = a.title.localeCompare(b.title, 'zh-Hans-CN');
        break;
      case 'id':
        comparison = Number(a.id.slice(2)) - Number(b.id.slice(2));
        break;
    }
    if (comparison !== 0) return comparison * direction;
    // 稳定 tie-break：同值时按 ID 升序，保证顺序可预测。
    return a.id.localeCompare(b.id);
  });
  return sorted;
}

export function selectVisibleTickets(tickets: readonly Ticket[], state: PageState): Ticket[] {
  return sortTickets(filterTickets(tickets, state), state);
}

export interface FacetCounts {
  statuses: Record<string, number>;
  priorities: Record<string, number>;
  categories: Record<string, number>;
}

/**
 * 分面计数：统计时忽略“当前正在计数的维度”自身的选择，
 * 但保留关键字与其他维度的筛选，符合常见分面交互预期。
 */
export function computeFacetCounts(tickets: readonly Ticket[], state: PageState): FacetCounts {
  const queryOnly: PageState = { ...state, statuses: [], priorities: [], categories: [] };
  const afterQuery = filterTickets(tickets, queryOnly);

  // 计数某一分面时，忽略该分面自身的选中值，保留其余维度。
  const forStatus = filterTickets(afterQuery, { ...queryOnly, priorities: state.priorities, categories: state.categories });
  const forPriority = filterTickets(afterQuery, { ...queryOnly, statuses: state.statuses, categories: state.categories });
  const forCategory = filterTickets(afterQuery, { ...queryOnly, statuses: state.statuses, priorities: state.priorities });

  const statuses: Record<string, number> = {};
  for (const code of STATUS_ORDER) {
    statuses[code] = forStatus.filter((t) => t.status === code).length;
  }
  const priorities: Record<string, number> = {};
  for (const code of PRIORITY_ORDER) {
    priorities[code] = forPriority.filter((t) => t.priority === code).length;
  }
  const categories: Record<string, number> = {};
  for (const code of CATEGORY_ORDER) {
    categories[code] = forCategory.filter((t) => t.category === code).length;
  }
  return { statuses, priorities, categories };
}

/** 统计当前筛选下可一键展开的行 ID（即全部可见行）。 */
export function visibleExpandedIds(visible: readonly Ticket[]): string[] {
  return visible.map((ticket) => ticket.id);
}
