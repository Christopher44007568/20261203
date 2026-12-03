import type {
  DemoState,
  EventKind,
  NavigationRecord,
  NavigationRequest,
  PendingGuard,
  TimelineEvent,
} from "./types";

let eventSequence = 0;

export const createId = (prefix: string) =>
  `${prefix}-${Date.now().toString(36)}-${(eventSequence += 1).toString(36)}`;

export function makeEvent(
  kind: EventKind,
  title: string,
  detail: string,
  startedAt: number,
  status: TimelineEvent["status"],
  route?: string,
  metadata?: TimelineEvent["metadata"],
): TimelineEvent {
  const at = Date.now();
  return {
    id: createId("evt"),
    kind,
    title,
    detail,
    at,
    offsetMs: Math.max(0, at - startedAt),
    status,
    route,
    metadata,
  };
}

export function findCompletionEvents(record: NavigationRecord) {
  const scroll = record.events.find((event) => event.kind === "scroll");
  const focus = record.events.find((event) => event.kind === "focus");
  return { scroll, focus };
}

export const guardReasons = {
  dirty: "工作区存在未保存更改",
  permission: "当前会话无权访问该区域",
} as const;

export const initialDemoState: DemoState = {
  isDirty: true,
  activeProject: "Atlas",
};

export function seedRecords(): NavigationRecord[] {
  const baseTime = Date.now() - 42_000;
  const build = (
    id: string,
    offset: number,
    outcome: NavigationRecord["outcome"],
    blocked: boolean,
  ): NavigationRecord => {
    const startedAt = baseTime + offset;
    const eventAt = (ms: number) => startedAt + ms;
    const makeSeedEvent = (
      kind: EventKind,
      title: string,
      detail: string,
      ms: number,
      status: TimelineEvent["status"],
      route?: string,
      metadata?: TimelineEvent["metadata"],
    ): TimelineEvent => ({
      id: `${id}-${kind}-${ms}`,
      kind,
      title,
      detail,
      at: eventAt(ms),
      offsetMs: ms,
      status,
      route,
      metadata,
    });

    const events: TimelineEvent[] = [
      makeSeedEvent("intent", "记录跳转意图", "用户点击「洞察」，目标 /insights", 0, "neutral", undefined, {
        来源: "主导航",
      }),
      makeSeedEvent("start", "导航开始", "创建导航事务并冻结当前快照", 12, "pending"),
      blocked
        ? makeSeedEvent(
            "guard",
            "守卫拦截",
            "未保存更改守卫阻止离开 /workspace",
            74,
            "blocked",
            "/workspace",
            { 规则: "dirty-state-guard", 结果: "BLOCK" },
          )
        : makeSeedEvent(
            "guard",
            "守卫通过",
            "用户确认放弃草稿，允许离开 /workspace",
            74,
            "passed",
            "/workspace",
            { 规则: "dirty-state-guard", 结果: "PASS" },
          ),
      blocked
        ? makeSeedEvent(
            "cancel",
            "导航取消",
            "停留在 /workspace，仅记录取消原因",
            96,
            "blocked",
            "/workspace",
          )
        : makeSeedEvent("complete", "路由完成", "浏览器地址与页面状态已切换", 102, "done", "/insights"),
    ];

    if (!blocked) {
      events.push(
        makeSeedEvent(
          "scroll",
          "滚动恢复",
          "恢复 /insights 的上次位置 y=184",
          132,
          "done",
          "/insights",
          { y: 184, policy: "restore" },
        ),
        makeSeedEvent(
          "focus",
          "焦点恢复",
          "焦点移至页面标题 #insights-title",
          158,
          "done",
          "/insights",
          { target: "#insights-title", reason: "route-change" },
        ),
      );
    }

    return {
      id,
      label: blocked ? "尝试 A" : "尝试 B",
      from: "/workspace",
      to: "/insights",
      fromLabel: "工作区",
      toLabel: "洞察",
      trigger: "seed",
      startedAt,
      finishedAt: blocked ? eventAt(96) : eventAt(158),
      outcome,
      events,
      guardResult: blocked ? "blocked" : "passed",
      cancelReason: blocked ? guardReasons.dirty : undefined,
    };
  };

  return [
    build("seed-a", 0, "canceled", true),
    build("seed-b", 19_000, "completed", false),
  ];
}

export const isDirtyGuardActive = (request: NavigationRequest, state: DemoState) =>
  state.isDirty &&
  request.to !== "/workspace" &&
  !request.force &&
  request.trigger !== "history";

export function createPendingGuard(
  record: NavigationRecord,
  request: NavigationRequest,
): PendingGuard {
  return {
    navigationId: record.id,
    to: request.to,
    toLabel: request.toLabel,
    fromLabel: request.fromLabel,
  };
}
