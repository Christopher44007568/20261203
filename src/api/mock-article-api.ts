import type {
  ArticleListItem,
  ArticlePayload,
  ArticleStreamFetcher
} from "./article.js";

export interface MockApiOptions {
  /** 总耗时（渐进推送按其均分） */
  totalDelayMs?: number;
  /** 失败次数：前 N 次调用 reject，之后成功，用于验证重试 */
  failTimes?: number;
  /** 推送过程中的第几个分片失败（含），缺省表示中途不失败 */
  failAtChunk?: number;
  itemCount?: number;
  title?: string;
}

const ITEM_WORDS = ["设计令牌", "占位布局", "状态机", "渐进替换", "滚动锚点"];

const delay = (ms: number, signal: AbortSignal): Promise<void> =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException("Aborted", "AbortError"));
      return;
    }
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal.addEventListener("abort", onAbort, { once: true });
  });

export function createMockStreamFetcher(
  options: MockApiOptions = {}
): ArticleStreamFetcher {
  const totalDelayMs = options.totalDelayMs ?? 1200;
  const itemCount = options.itemCount ?? 6;
  let attempts = 0;

  return async ({ onItem, signal }) => {
    attempts += 1;
    const shouldFail = attempts <= (options.failTimes ?? 0);
    const failAtChunk = options.failAtChunk;
    const chunkMs = totalDelayMs / itemCount;

    if (shouldFail) {
      await delay(Math.min(chunkMs * 2, totalDelayMs), signal);
      throw new Error("网络异常：服务暂时不可用（模拟第 " + attempts + " 次失败）");
    }

    const items: ArticleListItem[] = [];
    for (let index = 0; index < itemCount; index += 1) {
      await delay(chunkMs, signal);
      if (failAtChunk !== undefined && index + 1 === failAtChunk) {
        throw new Error("分片加载中断：第 " + failAtChunk + " 条数据获取失败");
      }
      const item: ArticleListItem = {
        id: "item-" + (index + 1),
        label: ITEM_WORDS[index % ITEM_WORDS.length] ?? ("条目 " + (index + 1)),
        detail: "第 " + (index + 1) + " 条异步数据，到达后就地替换对应骨架行。"
      };
      items.push(item);
      onItem(item);
    }

    const payload: ArticlePayload = {
      title: options.title ?? "异步内容面板（数据到达后稳定呈现）",
      items
    };
    return payload;
  };
}
