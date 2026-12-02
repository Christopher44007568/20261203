export { PauseController } from './PauseController';
export type { PauseControllerOptions } from './PauseController';
export { PauserStore } from './pauser.svelte';
export { PollingCoordinator } from './polling.svelte';
export type { PollingOptions, PollingStats } from './polling.svelte';
export { AnimationCoordinator } from './animation.svelte';
export { PauserTicker } from './ticker.svelte';
export { defaultClock, unionDuration } from './clock';
export type { ClockLike } from './clock';
export type {
  PauseEvent,
  PauseReason,
  PauseSegment,
  PauserListener,
  PauserSnapshot,
} from './types';
