import type { InjectionKey } from 'vue'
import type { QueryCoordinator } from './QueryCoordinator'

/** App 根组件提供的共享协调器注入键 */
export const COORDINATOR_KEY: InjectionKey<QueryCoordinator> = Symbol('race-query-coordinator')
