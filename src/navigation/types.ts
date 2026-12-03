export type NavigationOutcome = "running" | "completed" | "canceled";
export type EventKind =
  | "intent"
  | "start"
  | "guard"
  | "cancel"
  | "complete"
  | "scroll"
  | "focus";
export type EventStatus = "neutral" | "pending" | "passed" | "blocked" | "done";

export interface TimelineEvent {
  id: string;
  kind: EventKind;
  title: string;
  detail: string;
  at: number;
  offsetMs: number;
  status: EventStatus;
  route?: string;
  metadata?: Record<string, string | number>;
}

export interface NavigationRecord {
  id: string;
  label: string;
  from: string;
  to: string;
  fromLabel: string;
  toLabel: string;
  trigger: "click" | "programmatic" | "history" | "seed";
  startedAt: number;
  finishedAt?: number;
  outcome: NavigationOutcome;
  events: TimelineEvent[];
  guardResult?: "passed" | "blocked";
  cancelReason?: string;
}

export interface NavigationRequest {
  to: string;
  toLabel: string;
  fromLabel: string;
  reason?: string;
  force?: boolean;
  trigger?: NavigationRecord["trigger"];
}

export interface PendingGuard {
  navigationId: string;
  to: string;
  toLabel: string;
  fromLabel: string;
}

export interface DemoState {
  isDirty: boolean;
  activeProject: string;
}
