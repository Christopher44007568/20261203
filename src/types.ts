export type Category = 'all' | 'brand' | 'interior' | 'digital' | 'editorial'
export type Style = 'all' | 'minimal' | 'organic' | 'retro' | 'experimental'
export type SortMode = 'recent' | 'title'

export interface FilterState {
  query: string
  category: Category
  style: Style
  onlyFavorites: boolean
  sort: SortMode
}

export type FilterKey = keyof FilterState

export interface InspirationItem {
  id: string
  title: string
  author: string
  category: Exclude<Category, 'all'>
  style: Exclude<Style, 'all'>
  favorite: boolean
  updatedAt: number
  tags: string[]
  visual: string
  monogram: string
}

export interface HistoryEntry {
  id: string
  filters: FilterState
  createdAt: number
  updatedAt: number
  resultCount: number
  scrollY: number
  lastEditedKey: FilterKey | null
}
