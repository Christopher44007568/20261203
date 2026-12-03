import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type PropsWithChildren,
} from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { createId, isDirtyGuardActive, makeEvent, seedRecords } from "./timelineStore";
import type {
  DemoState,
  NavigationRecord,
  NavigationRequest,
  PendingGuard,
  TimelineEvent,
} from "./types";

interface TimelineContextValue {
  records: NavigationRecord[];
  activeRecord: NavigationRecord | undefined;
  activeId: string | null;
  compareIds: string[];
  compareOpen: boolean;
  pendingGuard: PendingGuard | null;
  demoState: DemoState;
  setActiveId: (id: string) => void;
  toggleCompare: (id: string) => void;
  clearTimeline: () => void;
  openCompare: () => void;
  closeCompare: () => void;
  requestNavigation: (request: NavigationRequest) => void;
  resolvePendingGuard: (accept: boolean) => void;
  updateDemoState: (patch: Partial<DemoState>) => void;
}

const TimelineContext = createContext<TimelineContextValue | null>(null);
const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

const routeTitleId = (path: string) => {
  const segment = path.split("/").filter(Boolean).pop() ?? "overview";
  return `#${segment}-title`;
};

export function TimelineProvider({ children }: PropsWithChildren) {
  const navigate = useNavigate();
  const location = useLocation();
  const [records, setRecords] = useState<NavigationRecord[]>(seedRecords);
  const [activeId, setActiveId] = useState<string | null>("seed-b");
  const [compareIds, setCompareIds] = useState<string[]>(["seed-a", "seed-b"]);
  const [compareOpen, setCompareOpen] = useState(false);
  const [pendingGuard, setPendingGuard] = useState<PendingGuard | null>(null);
  const [demoState, setDemoState] = useState<DemoState>({
    isDirty: true,
    activeProject: "Atlas",
  });

  const demoStateRef = useRef(demoState);
  const inFlightRef = useRef<string | null>(null);
  const deliveryRef = useRef<{ recordId: string; to: string } | null>(null);
  const scrollPositions = useRef(new Map<string, number>());
  const routeSeenRef = useRef(location.pathname);

  useEffect(() => {
    const captureScrollPosition = () => {
      const viewport = document.querySelector<HTMLElement>("#route-viewport");
      scrollPositions.current.set(routeSeenRef.current, viewport?.scrollTop ?? 0);
    };
    window.addEventListener("popstate", captureScrollPosition);
    return () => window.removeEventListener("popstate", captureScrollPosition);
  }, []);

  useEffect(() => {
    demoStateRef.current = demoState;
  }, [demoState]);

  const patchRecord = useCallback(
    (id: string, patch: Partial<NavigationRecord> | ((record: NavigationRecord) => NavigationRecord)) => {
      setRecords((current) =>
        current.map((record) => {
          if (record.id !== id) return record;
          return typeof patch === "function" ? patch(record) : { ...record, ...patch };
        }),
      );
    },
    [],
  );

  const appendEvent = useCallback((id: string, event: TimelineEvent) => {
    setRecords((current) =>
      current.map((record) =>
        record.id === id ? { ...record, events: [...record.events, event] } : record,
      ),
    );
  }, []);

  const updateDemoState = useCallback((patch: Partial<DemoState>) => {
    setDemoState((current) => {
      const next = { ...current, ...patch };
      demoStateRef.current = next;
      return next;
    });
  }, []);

  const finishDelivery = useCallback(
    async (delivery: { recordId: string; to: string }) => {
      const record = records.find((item) => item.id === delivery.recordId);
      const startedAt = record?.startedAt ?? Date.now();
      await wait(55);
      appendEvent(
        delivery.recordId,
        makeEvent("complete", "路由完成", "地址栏、路由上下文与页面树已同步", startedAt, "done", delivery.to),
      );
      await wait(18);

      const viewport = document.querySelector<HTMLElement>("#route-viewport");
      const restoreY = scrollPositions.current.get(delivery.to) ?? 0;
      const beforeY = viewport?.scrollTop ?? 0;
      viewport?.scrollTo({ top: restoreY, behavior: "auto" });
      appendEvent(
        delivery.recordId,
        makeEvent(
          "scroll",
          "滚动恢复",
          restoreY === 0
            ? `新路由从顶部开始 · y=${beforeY} → 0`
            : `恢复 ${delivery.to} 的历史位置 · y=${beforeY} → ${restoreY}`,
          startedAt,
          "done",
          delivery.to,
          { y: restoreY, policy: restoreY === 0 ? "top" : "restore" },
        ),
      );

      const focusTarget = routeTitleId(delivery.to);
      const focusNode = document.querySelector<HTMLElement>(focusTarget);
      focusNode?.focus({ preventScroll: true });
      appendEvent(
        delivery.recordId,
        makeEvent(
          "focus",
          "焦点恢复",
          `焦点移至页面标题 ${focusTarget}，避免读屏上下文丢失`,
          startedAt,
          "done",
          delivery.to,
          { target: focusTarget, reason: "route-change" },
        ),
      );
      patchRecord(delivery.recordId, {
        outcome: "completed",
        finishedAt: Date.now(),
      });
      inFlightRef.current = null;
    },
    [appendEvent, patchRecord, records],
  );

  useEffect(() => {
    const previousPath = routeSeenRef.current;
    routeSeenRef.current = location.pathname;
    const delivery = deliveryRef.current;

    if (delivery && delivery.to === location.pathname) {
      deliveryRef.current = null;
      void finishDelivery(delivery);
      return;
    }

    if (previousPath !== location.pathname && !inFlightRef.current) {
      const from = previousPath;
      const to = location.pathname;
      const startedAt = Date.now();
      const id = createId("nav");
      const externalRecord: NavigationRecord = {
        id,
        label: "浏览器导航",
        from,
        to,
        fromLabel: from,
        toLabel: to,
        trigger: "history",
        startedAt,
        outcome: "completed",
        finishedAt: startedAt,
        guardResult: "passed",
        events: [
          makeEvent("intent", "记录跳转意图", "由浏览器前进或后退触发", startedAt, "neutral", to),
          makeEvent("start", "导航开始", "接收 history 路由变更", startedAt, "pending"),
          makeEvent("guard", "守卫通过", "浏览器导航不触发离开守卫", startedAt, "passed", from),
          makeEvent("complete", "路由完成", "页面树已同步到目标地址", startedAt, "done", to),
        ],
      };
      setRecords((current) => [...current, externalRecord]);
      setActiveId(id);
      setCompareIds((current) => (current.length === 2 ? [current[1], id] : [...current, id].slice(-2)));

      window.setTimeout(() => {
        const viewport = document.querySelector<HTMLElement>("#route-viewport");
        const restoreY = scrollPositions.current.get(to) ?? 0;
        const beforeY = viewport?.scrollTop ?? 0;
        viewport?.scrollTo({ top: restoreY, behavior: "auto" });
        appendEvent(
          id,
          makeEvent(
            "scroll",
            "滚动恢复",
            restoreY === 0
              ? `新路由从顶部开始 · y=${beforeY} → 0`
              : `恢复 ${to} 的历史位置 · y=${beforeY} → ${restoreY}`,
            startedAt,
            "done",
            to,
            { y: restoreY, policy: restoreY === 0 ? "top" : "restore" },
          ),
        );

        const focusTarget = routeTitleId(to);
        document.querySelector<HTMLElement>(focusTarget)?.focus({ preventScroll: true });
        appendEvent(
          id,
          makeEvent(
            "focus",
            "焦点恢复",
            `焦点移至页面标题 ${focusTarget}，避免读屏上下文丢失`,
            startedAt,
            "done",
            to,
            { target: focusTarget, reason: "history-navigation" },
          ),
        );
        patchRecord(id, { finishedAt: Date.now() });
      }, 60);
    }
  }, [appendEvent, finishDelivery, location.pathname, patchRecord]);

  const requestNavigation = useCallback(
    (request: NavigationRequest) => {
      if (inFlightRef.current) return;
      const from = location.pathname;
      if (from === request.to && !request.force) return;

      const startedAt = Date.now();
      const id = createId("nav");
      const record: NavigationRecord = {
        id,
        label: `导航 ${records.filter((item) => item.trigger !== "seed").length + 1}`,
        from,
        to: request.to,
        fromLabel: request.fromLabel,
        toLabel: request.toLabel,
        trigger: request.trigger ?? "click",
        startedAt,
        outcome: "running",
        events: [
          makeEvent(
            "intent",
            "记录跳转意图",
            request.reason ?? `用户请求从「${request.fromLabel}」前往「${request.toLabel}」`,
            startedAt,
            "neutral",
            request.to,
            { 来源: request.trigger ?? "click", 目标: request.to },
          ),
        ],
      };

      inFlightRef.current = id;
      setRecords((current) => [...current, record]);
      setActiveId(id);
      setCompareIds((current) => (current.length === 2 ? [current[1], id] : [...current, id].slice(-2)));
      setPendingGuard(null);

      void (async () => {
        await wait(24);
        appendEvent(id, makeEvent("start", "导航开始", "创建导航事务并冻结当前路由快照", startedAt, "pending", request.to));
        const viewport = document.querySelector<HTMLElement>("#route-viewport");
        scrollPositions.current.set(from, viewport?.scrollTop ?? 0);

        await wait(54);
        const blocked = isDirtyGuardActive(request, demoStateRef.current);
        if (blocked) {
          appendEvent(
            id,
            makeEvent(
              "guard",
              "守卫拦截",
              "未保存更改守卫阻止离开当前工作区",
              startedAt,
              "blocked",
              from,
              { 规则: "dirty-state-guard", 结果: "BLOCK" },
            ),
          );
          await wait(24);
          appendEvent(
            id,
            makeEvent("cancel", "导航取消", "停留在原路由，等待用户处理未保存内容", startedAt, "blocked", from),
          );
          patchRecord(id, {
            outcome: "canceled",
            guardResult: "blocked",
            cancelReason: "工作区存在未保存更改",
            finishedAt: Date.now(),
          });
          setPendingGuard({
            navigationId: id,
            to: request.to,
            toLabel: request.toLabel,
            fromLabel: request.fromLabel,
          });
          inFlightRef.current = null;
          return;
        }

        appendEvent(
          id,
          makeEvent(
            "guard",
            "守卫通过",
            request.force ? "用户确认放弃草稿，放行本次导航" : "没有会阻止跳转的守卫规则",
            startedAt,
            "passed",
            from,
            { 规则: "dirty-state-guard", 结果: "PASS" },
          ),
        );
        if (request.force) updateDemoState({ isDirty: false });
        deliveryRef.current = { recordId: id, to: request.to };
        navigate(request.to);
      })();
    },
    [appendEvent, location.pathname, navigate, patchRecord, records, updateDemoState],
  );

  const toggleCompare = useCallback((id: string) => {
    setCompareIds((current) => {
      if (current.includes(id)) return current.filter((item) => item !== id);
      if (current.length === 2) return [current[1], id];
      return [...current, id];
    });
  }, []);

  const resolvePendingGuard = useCallback(
    (accept: boolean) => {
      const pending = pendingGuard;
      setPendingGuard(null);
      if (!pending) return;
      if (accept) {
        requestNavigation({
          to: pending.to,
          toLabel: pending.toLabel,
          fromLabel: pending.fromLabel,
          reason: "用户确认放弃草稿，再次发起导航",
          force: true,
        });
      }
    },
    [pendingGuard, requestNavigation],
  );

  const clearTimeline = useCallback(() => {
    setRecords([]);
    setActiveId(null);
    setCompareIds([]);
    setCompareOpen(false);
  }, []);

  const openCompare = useCallback(() => {
    if (compareIds.length === 2) setCompareOpen(true);
  }, [compareIds.length]);

  const activeRecord = records.find((record) => record.id === activeId) ?? records.at(-1);

  return (
    <TimelineContext.Provider
      value={{
        records,
        activeRecord,
        activeId,
        compareIds,
        compareOpen,
        pendingGuard,
        demoState,
        setActiveId,
        toggleCompare,
        clearTimeline,
        openCompare,
        closeCompare: () => setCompareOpen(false),
        requestNavigation,
        resolvePendingGuard,
        updateDemoState,
      }}
    >
      {children}
    </TimelineContext.Provider>
  );
}

export function useNavigationTimeline() {
  const context = useContext(TimelineContext);
  if (!context) throw new Error("useNavigationTimeline must be used within TimelineProvider");
  return context;
}
