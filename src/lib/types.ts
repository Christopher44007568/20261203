export type RouteName = 'home' | 'stories' | 'story' | 'system' | 'not-found'

export interface Route {
  name: RouteName
  path: string
  title: string
  params: {
    id?: string
  }
}

export type NavigationMode = 'initial' | 'push' | 'pop' | 'replace'
export type PopDirection = 'back' | 'forward' | 'unknown'

export interface AnchorSnapshot {
  id: string
  top: number
}

export interface FocusSnapshot {
  id: string
}

export interface PageSnapshot {
  key: string
  url: string
  scrollX: number
  scrollY: number
  anchor: AnchorSnapshot | null
  focus: FocusSnapshot | null
}

export interface AppHistoryState {
  app: 'fieldnotes'
  key: string
  index: number
  page: PageSnapshot
}

export interface Navigation {
  id: number
  mode: NavigationMode
  direction: PopDirection
  from: Route | null
  to: Route
  restored: boolean
}
