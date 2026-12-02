export interface ArticleListItem {
  id: string;
  label: string;
  detail: string;
}

export interface ArticlePayload {
  title: string;
  /** 渐进返回的列表项，按顺序增量到达 */
  items: ArticleListItem[];
}

export interface ArticleFetcher {
  (signal: AbortSignal): Promise<ArticlePayload>;
}

export interface StreamCallbacks {
  onItem: (item: ArticleListItem) => void;
  signal: AbortSignal;
}

export interface ArticleStreamFetcher {
  (callbacks: StreamCallbacks): Promise<ArticlePayload>;
}
