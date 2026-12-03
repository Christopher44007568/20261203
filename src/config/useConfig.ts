import { useSyncExternalStore } from 'react';
import { configStore, ConfigStore } from './store';
import type { ConfigState, SectionId } from './types';

/** Subscribe to the whole config state (small tree; actions are stable). */
export function useConfigState(store: ConfigStore = configStore): ConfigState {
  return useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);
}

/**
 * Subscribe to a single resolved config section.
 * The snapshot reference only changes when that section is recommitted.
 */
export function useConfigSection<S extends SectionId>(
  section: S,
  store: ConfigStore = configStore,
): ConfigState['resolved'][S] {
  return useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().resolved[section],
    () => store.getSnapshot().resolved[section],
  );
}

/** Per-section revision (reload generation counter). */
export function useSectionRevision(section: SectionId, store: ConfigStore = configStore): number {
  return useSyncExternalStore(
    store.subscribe,
    () => store.getSnapshot().revisions[section],
    () => store.getSnapshot().revisions[section],
  );
}
