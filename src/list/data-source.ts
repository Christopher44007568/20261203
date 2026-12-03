import type { ListItem } from "./types.js";

export interface FetchOptions {
  /** Ids the data source should remove before answering the request. */
  removeIds?: string[];
  /** Simulated network latency in milliseconds. */
  latencyMs?: number;
}

export interface ListDataSource {
  fetch(options?: FetchOptions): Promise<ListItem[]>;
  get items(): ListItem[];
}

const CATEGORIES = ["Fruit", "Vegetable", "Grain", "Dairy"];

function seedItems(): ListItem[] {
  return Array.from({ length: 24 }, (_, index) => ({
    id: `item-${String(index + 1).padStart(2, "0")}`,
    label: `${CATEGORIES[index % CATEGORIES.length]} ${index + 1}`,
    category: CATEGORIES[index % CATEGORIES.length],
  }));
}

/**
 * In-memory async data source. Every fetch resolves with the current list,
 * allowing tests and the demo to model deletions arriving from the server.
 */
export class MockListDataSource implements ListDataSource {
  #items: ListItem[] = seedItems();
  latencyMs = 120;

  get items(): ListItem[] {
    return this.#items;
  }

  async fetch(options: FetchOptions = {}): Promise<ListItem[]> {
    const { removeIds = [], latencyMs = this.latencyMs } = options;
    await new Promise((resolve) => setTimeout(resolve, latencyMs));
    if (removeIds.length > 0) {
      const removed = new Set(removeIds);
      this.#items = this.#items.filter((item) => !removed.has(item.id));
    }
    return this.#items.map((item) => ({ ...item }));
  }
}
