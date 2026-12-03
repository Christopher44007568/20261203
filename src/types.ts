export interface NameOption {
  id: number
  name: string
  code: string
}

export interface SearchRequest {
  type: 'search'
  requestId: number
  query: string
}

export interface PageRequest {
  type: 'page'
  requestId: number
  queryId: number
  offset: number
  limit: number
}

export type WorkerRequest = SearchRequest | PageRequest

export interface SearchResultMessage {
  type: 'search-result'
  requestId: number
  queryId: number
  total: number
  offset: number
  items: NameOption[]
}

export interface PageResultMessage {
  type: 'page-result'
  requestId: number
  queryId: number
  offset: number
  items: NameOption[]
}

export interface ReadyMessage {
  type: 'ready'
  total: number
}

export type WorkerResponse = SearchResultMessage | PageResultMessage | ReadyMessage
