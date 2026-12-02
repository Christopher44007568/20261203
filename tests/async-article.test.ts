import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ArticleListItem, ArticlePayload, ArticleStreamFetcher } from "../src/api/article.js";
import { defineAsyncArticle, type AsyncArticle } from "../src/components/async-article.js";

defineAsyncArticle();

let host: HTMLDivElement;

interface PendingCall {
  resolve: (payload: ArticlePayload) => void;
  reject: (error: Error) => void;
  pushItem: (item: ArticleListItem) => void;
  signal: AbortSignal;
}

function createQueuedFetcher(): {
  fetcher: ArticleStreamFetcher;
  calls: PendingCall[];
} {
  const calls: PendingCall[] = [];
  const fetcher: ArticleStreamFetcher = ({ onItem, signal }) =>
    new Promise<ArticlePayload>((resolve, reject) => {
      calls.push({
        resolve,
        reject,
        pushItem: (item) => onItem(item),
        signal
      });
    });
  return { fetcher, calls };
}

function makeItem(index: number): ArticleListItem {
  return {
    id: "item-" + index,
    label: "条目 " + index,
    detail: "详情 " + index
  };
}

function mount(attributes: Record<string, string> = {}): AsyncArticle {
  const element = document.createElement("async-article") as AsyncArticle;
  for (const [name, value] of Object.entries(attributes)) {
    element.setAttribute(name, value);
  }
  host.append(element);
  return element;
}

function skeletonActive(element: AsyncArticle): boolean {
  return Array.from(element.shadowRoot!.querySelectorAll("ui-skeleton")).some((node) =>
    node.hasAttribute("active")
  );
}

function readyRows(element: AsyncArticle): HTMLLIElement[] {
  return Array.from(
    element.shadowRoot!.querySelectorAll<HTMLLIElement>('li[data-state="ready"]')
  );
}

describe("async-article", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.append(host);
  });

  afterEach(() => {
    vi.useRealTimers();
    host.remove();
  });

  it("快速成功：骨架从未激活，标题与列表直接进入终态", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "4", "skeleton-delay": "200", "min-skeleton": "400" });
    element.setFetcher(fetcher);

    const payload: ArticlePayload = {
      title: "真实标题",
      items: [1, 2, 3, 4].map(makeItem)
    };
    await vi.advanceTimersByTimeAsync(50);
    calls[0]!.resolve(payload);
    await vi.advanceTimersByTimeAsync(0);

    expect(skeletonActive(element)).toBe(false);
    expect(element.shadowRoot!.querySelectorAll("h2").length).toBe(1);
    const title = element.shadowRoot!.querySelector<HTMLElement>(".title__text")!;
    expect(title.textContent).toBe("真实标题");
    expect(title.hidden).toBe(false);
    expect(readyRows(element)).toHaveLength(4);
    expect(element.shadowRoot!.querySelector<HTMLElement>(".panel__error")!.hidden).toBe(true);
  });

  it("慢速成功：骨架延迟激活并满足最短展示，分片渐进替换骨架行", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "3", "skeleton-delay": "200", "min-skeleton": "400" });
    element.setFetcher(fetcher);

    await vi.advanceTimersByTimeAsync(199);
    expect(skeletonActive(element)).toBe(false);

    await vi.advanceTimersByTimeAsync(2);
    expect(skeletonActive(element)).toBe(true);

    calls[0]!.pushItem(makeItem(1));
    calls[0]!.pushItem(makeItem(2));
    await vi.advanceTimersByTimeAsync(0);
    expect(readyRows(element)).toHaveLength(2);
    expect(
      element.shadowRoot!.querySelectorAll('li[data-state="skeleton"]')
    ).toHaveLength(1);

    calls[0]!.resolve({ title: "渐进标题", items: [1, 2, 3].map(makeItem) });
    await vi.advanceTimersByTimeAsync(399);
    expect(skeletonActive(element)).toBe(true);

    await vi.advanceTimersByTimeAsync(2);
    expect(skeletonActive(element)).toBe(false);
    expect(element.shadowRoot!.querySelector<HTMLElement>(".title__text")!.textContent).toBe(
      "渐进标题"
    );
    expect(readyRows(element)).toHaveLength(3);
    expect(
      element.shadowRoot!.querySelectorAll('li[data-state="skeleton"]')
    ).toHaveLength(0);
  });

  it("错误态保留标题与列表框架，按钮可操作；重试成功不重复插入标题", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "3" });
    element.setFetcher(fetcher);

    await vi.advanceTimersByTimeAsync(250);
    calls[0]!.reject(new Error("网络错误"));
    await vi.advanceTimersByTimeAsync(500);

    const errorBox = element.shadowRoot!.querySelector<HTMLDivElement>(".panel__error")!;
    expect(errorBox.hidden).toBe(false);
    expect(errorBox.querySelector(".error__message")!.textContent).toBe("网络错误");
    expect(
      element.shadowRoot!.querySelectorAll<HTMLButtonElement>("button:not([hidden])")
        .length
    ).toBeGreaterThanOrEqual(3);
    expect(
      element.shadowRoot!.querySelectorAll("h2")
    ).toHaveLength(1);
    expect(
      element.shadowRoot!.querySelectorAll('li[data-state="skeleton"]')
    ).toHaveLength(3);

    const retry = element.shadowRoot!.querySelector<HTMLButtonElement>(".error__retry")!;
    retry.click();
    await vi.advanceTimersByTimeAsync(250);
    expect(calls).toHaveLength(2);

    calls[1]!.resolve({
      title: "重试后的标题",
      items: [1, 2, 3].map(makeItem)
    });
    await vi.advanceTimersByTimeAsync(500);

    expect(element.shadowRoot!.querySelectorAll("h2")).toHaveLength(1);
    expect(element.shadowRoot!.querySelector<HTMLElement>(".title__text")!.textContent).toBe(
      "重试后的标题"
    );
    expect(readyRows(element)).toHaveLength(3);
    expect(
      element.shadowRoot!.querySelector<HTMLElement>(".panel__error")!.hidden
    ).toBe(true);
  });

  it("分片中断时保留已到达内容，重试从骨架重新开始且无重复行", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "4" });
    element.setFetcher(fetcher);

    await vi.advanceTimersByTimeAsync(250);
    calls[0]!.pushItem(makeItem(1));
    calls[0]!.pushItem(makeItem(2));
    calls[0]!.reject(new Error("分片中断"));
    await vi.advanceTimersByTimeAsync(500);

    expect(readyRows(element)).toHaveLength(2);
    expect(
      element.shadowRoot!.querySelectorAll('li[data-state="skeleton"]')
    ).toHaveLength(2);
    expect(element.shadowRoot!.querySelector<HTMLElement>(".panel__error")!.hidden).toBe(false);

    element.shadowRoot!.querySelector<HTMLButtonElement>(".error__retry")!.click();
    await vi.advanceTimersByTimeAsync(0);

    expect(
      element.shadowRoot!.querySelectorAll('li[data-state="skeleton"]')
    ).toHaveLength(4);
    expect(readyRows(element)).toHaveLength(0);

    calls[1]!.resolve({
      title: "最终标题",
      items: [1, 2, 3, 4].map(makeItem)
    });
    await vi.advanceTimersByTimeAsync(700);

    expect(element.shadowRoot!.querySelectorAll("li")).toHaveLength(4);
    expect(readyRows(element)).toHaveLength(4);
  });

  it("重试期间保持滚动锚点：顶部插入内容后滚动位置得到补偿", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "2" });

    const scrollRoot = document.createElement("div");
    scrollRoot.append(element);
    host.append(scrollRoot);
    scrollRoot.scrollTop = 120;
    scrollRoot.getBoundingClientRect = () =>
      ({ top: 0, height: 500, width: 400, left: 0, right: 400, bottom: 500 }) as DOMRect;
    element.setScrollRoot(scrollRoot);
    element.setFetcher(fetcher);

    const stubRows = (firstTop: number, secondTop: number): void => {
      const rows = element.shadowRoot!.querySelectorAll<HTMLLIElement>("li");
      const rects = [firstTop, secondTop];
      rows.forEach((row, index) => {
        const top = rects[index]!;
        row.getBoundingClientRect = () =>
          ({ top, height: 60, width: 300, left: 0, right: 300, bottom: top + 60 }) as DOMRect;
      });
    };

    // 先制造一次错误态，此时骨架行已稳定存在并可打几何桩。
    await vi.advanceTimersByTimeAsync(250);
    calls[0]!.reject(new Error("第一次失败"));
    await vi.advanceTimersByTimeAsync(500);

    // 打桩后再点重试：捕获到的锚点 offsetTop=20，重建后变为 110（下移 90px）。
    stubRows(20, 80);

    element.shadowRoot!.querySelector<HTMLButtonElement>(".error__retry")!.click();
    // 点击后同步完成骨架重建；在任何定时器推进前打桩，保证锚点快照不被覆盖。
    stubRows(110, 170);

    calls[1]!.resolve({ title: "标题", items: [1, 2].map(makeItem) });
    await vi.advanceTimersByTimeAsync(500);

    expect(scrollRoot.scrollTop).toBe(210);
  });

  it("卸载后挂起请求被中止，且不再操作 DOM", async () => {
    const { fetcher, calls } = createQueuedFetcher();
    const element = mount({ rows: "2" });
    element.setFetcher(fetcher);

    await vi.advanceTimersByTimeAsync(0);
    element.remove();

    expect(calls[0]!.signal.aborted).toBe(true);
    expect(() =>
      calls[0]!.resolve({ title: "迟到的标题", items: [] })
    ).not.toThrow();
    await vi.advanceTimersByTimeAsync(1000);
  });
});
