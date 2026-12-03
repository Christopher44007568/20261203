import { useMemo, useRef, useSyncExternalStore } from 'react';
import { TICKET_IDS } from '../data/tickets';
import { UrlStateController, createBrowserHistoryPort, type ControllerSnapshot } from '../url-state/historySync';
import { createDefaultState, toggleEnum } from '../url-state/schema';
import type {
  CategoryCode,
  HistoryMode,
  PageState,
  PriorityCode,
  SortDir,
  SortKey,
  StatusCode,
} from '../url-state/types';

export interface UrlSyncedPage extends ControllerSnapshot {
  setQuery: (query: string) => void;
  toggleStatus: (code: StatusCode) => void;
  togglePriority: (code: PriorityCode) => void;
  toggleCategory: (code: CategoryCode) => void;
  setSort: (key: SortKey) => void;
  toggleExpanded: (id: string) => void;
  expandAllVisible: (ids: string[]) => void;
  collapseAll: () => void;
  resetView: () => void;
  dismissNotice: (id: string) => void;
  dismissAllNotices: () => void;
  cleanUrlAndDismiss: () => void;
}

/**
 * 把 UrlStateController 接入 React：
 * - 状态快照通过 useSyncExternalStore 订阅；
 * - 所有交互动作都是显式 commit，历史写入策略集中在控制器；
 * - 控制器在组件生命周期内单例，popstate 由控制器长期监听。
 */
export function useUrlSyncedPage(): UrlSyncedPage {
  const controllerRef = useRef<UrlStateController | null>(null);
  if (controllerRef.current === null) {
    controllerRef.current = new UrlStateController(createBrowserHistoryPort(), {
      knownTicketIds: TICKET_IDS,
    });
  }
  const controller = controllerRef.current;

  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot);

  return useMemo<UrlSyncedPage>(() => {
    const commit = (next: PageState, mode: HistoryMode = 'push') => controller.commit(next, mode);

    return {
      ...snapshot,
      setQuery: (query) => commit({ ...snapshot.state, query }, 'replace'),
      toggleStatus: (code) =>
        commit({ ...snapshot.state, statuses: toggleEnum(snapshot.state.statuses, code) }),
      togglePriority: (code) =>
        commit({ ...snapshot.state, priorities: toggleEnum(snapshot.state.priorities, code) }),
      toggleCategory: (code) =>
        commit({ ...snapshot.state, categories: toggleEnum(snapshot.state.categories, code) }),
      setSort: (key) => {
        const current = snapshot.state;
        if (current.sortKey === key) {
          const sortDir: SortDir = current.sortDir === 'asc' ? 'desc' : 'asc';
          commit({ ...current, sortDir });
        } else {
          // 文本 / 编号列首次点击默认升序，时间 / 优先级列默认降序。
          const sortDir: SortDir = key === 'title' || key === 'id' ? 'asc' : 'desc';
          commit({ ...current, sortKey: key, sortDir });
        }
      },
      toggleExpanded: (id) => {
        const expandedIds = snapshot.state.expandedIds.includes(id)
          ? snapshot.state.expandedIds.filter((item) => item !== id)
          : [...snapshot.state.expandedIds, id].sort();
        commit({ ...snapshot.state, expandedIds });
      },
      expandAllVisible: (ids) => {
        const merged = [...new Set([...snapshot.state.expandedIds, ...ids])].sort();
        commit({ ...snapshot.state, expandedIds: merged });
      },
      collapseAll: () => commit({ ...snapshot.state, expandedIds: [] }),
      resetView: () => commit(createDefaultState()),
      dismissNotice: (id) => controller.dismissNotice(id),
      dismissAllNotices: () => controller.dismissAllNotices(),
      cleanUrlAndDismiss: () => controller.cleanUrlAndDismiss(),
    };
  }, [controller, snapshot]);
}
