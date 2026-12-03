// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import "../src/list/focus-keeper-list.js";
import type { FocusKeeperList } from "../src/list/focus-keeper-list.js";
import type { ListRow } from "../src/list/list-row.js";
import { MockListDataSource } from "../src/list/data-source.js";

function flush(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 0));
}

describe("focus-keeper-list", () => {
  let host: FocusKeeperList;
  let dataSource: MockListDataSource;

  beforeEach(async () => {
    vi.useRealTimers();
    document.body.innerHTML = "";
    dataSource = new MockListDataSource();
    dataSource.latencyMs = 0;
    host = document.createElement("focus-keeper-list") as FocusKeeperList;
    host.dataSource = dataSource;
    document.body.appendChild(host);
    await flush();
  });

  afterEach(() => {
    host.remove();
    vi.useRealTimers();
  });

  function rows(): ListRow[] {
    return [...host.shadowRoot!.querySelectorAll<ListRow>("list-row")];
  }

  function optionOf(rowEl: ListRow): HTMLElement {
    return rowEl.shadowRoot!.querySelector("[role='option']") as HTMLElement;
  }

  function row(id: string): ListRow | null {
    return rows().find((rowEl) => rowEl.item?.id === id) ?? null;
  }

  function option(id: string): HTMLElement {
    return optionOf(row(id)!);
  }

  function liveText(): string {
    return (
      host.shadowRoot!.querySelector(".live-region")?.textContent ?? ""
    ).trim();
  }

  function viewport(): HTMLDivElement {
    return host.shadowRoot!.querySelector(".viewport") as HTMLDivElement;
  }

  it("renders the seeded list with a single roving tabindex owner", () => {
    expect(rows()).toHaveLength(24);
    const tabbable = rows().filter((node) => optionOf(node).tabIndex === 0);
    expect(tabbable).toHaveLength(1);
    expect(tabbable[0].item!.id).toBe("item-01");
  });

  it("keeps focus, selection and scroll position across three refreshes", async () => {
    const target = option("item-08");
    target.focus();
    target.dispatchEvent(new MouseEvent("click", { bubbles: true, composed: true }));
    expect(host.selectedCount).toBe(1);

    const view = viewport();
    view.scrollTop = 137;

    for (let attempt = 1; attempt <= 3; attempt += 1) {
      await host.refresh();
      await flush();
      const active = rows().find((node) => optionOf(node).tabIndex === 0);
      expect(active?.item?.id, `refresh ${attempt} active id`).toBe("item-08");
      expect(
        host.shadowRoot!.activeElement,
        `refresh ${attempt} DOM focus`,
      ).toBe(row("item-08"));
      expect(view.scrollTop, `refresh ${attempt} scroll`).toBe(137);
    }
    expect(host.selectedCount).toBe(1);
  });

  it("moves focus to the successor when the focused item is deleted", async () => {
    option("item-08").focus();
    await host.refresh(["item-08"]);
    await flush();

    expect(row("item-08")).toBeNull();
    const active = rows().find((node) => optionOf(node).tabIndex === 0);
    expect(active?.item?.id).toBe("item-09");
    expect(host.shadowRoot!.activeElement).toBe(row("item-09"));
  });

  it("returns the expected neighbor after batch-deleting the current row", async () => {
    option("item-05").focus();
    // Select the focused row together with its neighbors on each side.
    option("item-05").click();
    option("item-06").click();
    option("item-04").click();
    await host.updateComplete;
    expect(host.selectedCount).toBe(3);

    const deleteButton = [
      ...host.shadowRoot!.querySelectorAll<HTMLButtonElement>("button"),
    ].find((button) => button.textContent?.includes("Delete selected"))!;
    expect(deleteButton.disabled).toBe(false);
    await host.refresh(["item-04", "item-05", "item-06"]);
    await flush();

    expect(row("item-04")).toBeNull();
    expect(row("item-05")).toBeNull();
    expect(row("item-06")).toBeNull();
    const active = rows().find((node) => optionOf(node).tabIndex === 0);
    expect(active?.item?.id).toBe("item-07");
    expect(host.shadowRoot!.activeElement).toBe(row("item-07"));
    expect(host.selectedCount).toBe(0);
  });

  it("announces exactly one final result per refresh", async () => {
    const announcer = host.shadowRoot!.querySelector(".live-region")!;
    const writes: string[] = [];
    const descriptor = Object.getOwnPropertyDescriptor(Element.prototype, "textContent")!;
    const spy = vi
      .spyOn(Element.prototype, "textContent", "set")
      .mockImplementation(function (this: Node, value: string | null) {
        if (this === announcer) writes.push(String(value));
        descriptor.set!.call(this, value);
      });

    option("item-10").focus();
    await host.refresh(["item-10"]);
    await flush();
    await host.updateComplete;

    const nonEmpty = writes.filter((value) => value !== "");
    const finalText = liveText();
    expect(nonEmpty, "only one non-empty write").toHaveLength(1);
    expect(nonEmpty[0]).toMatch(/Focused item removed/);
    expect(nonEmpty[0]).toContain("Grain 11");
    expect(finalText).toBe(nonEmpty[0]);
    spy.mockRestore();
  });

  it("filters the list and moves focus to the nearest visible neighbor", async () => {
    option("item-03").focus();
    const input = host.shadowRoot!.querySelector<HTMLInputElement>(".filter")!;
    input.value = "Fruit";
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    await host.updateComplete;

    const visibleIds = rows().map((node) => node.item!.id);
    expect(visibleIds).not.toContain("item-03");
    const active = rows().find((node) => optionOf(node).tabIndex === 0);
    expect(active?.item?.id).toBe("item-05");
    expect(liveText()).toContain("filtered out");
  });

  it("ignores stale responses when refreshes overlap", async () => {
    vi.useFakeTimers();
    let latestCall = 0;
    let removedCall = -1;
    host.dataSource = {
      get items() {
        return dataSource.items;
      },
      fetch: ({ removeIds = [] }: { removeIds?: string[] } = {}) => {
        const callId = ++latestCall;
        return new Promise((resolve) => {
          setTimeout(() => {
            if (callId === latestCall && removeIds.length > 0) removedCall = callId;
            if (callId !== latestCall || removedCall !== callId) {
              resolve(dataSource.items.map((item) => ({ ...item })));
              return;
            }
            const removed = new Set(removeIds);
            resolve(
              dataSource.items
                .filter((item) => !removed.has(item.id))
                .map((item) => ({ ...item })),
            );
          }, 50);
        });
      },
    };
    const slow = host.refresh(["item-02"]);
    const fast = host.refresh();
    await vi.advanceTimersByTimeAsync(500);
    await Promise.allSettled([slow, fast]);
    await host.updateComplete;
    // The first request was superseded, so item-02 must still be present.
    expect(row("item-02")).not.toBeNull();
    vi.useRealTimers();
  });

  it("moves the roving tabindex with arrow keys and Home/End", async () => {
    const view = viewport();
    option("item-01").focus();

    view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowDown", bubbles: true }));
    await host.updateComplete;
    expect(rows().find((node) => optionOf(node).tabIndex === 0)?.item?.id).toBe("item-02");

    view.dispatchEvent(new KeyboardEvent("keydown", { key: "End", bubbles: true }));
    await host.updateComplete;
    expect(rows().find((node) => optionOf(node).tabIndex === 0)?.item?.id).toBe("item-24");

    view.dispatchEvent(new KeyboardEvent("keydown", { key: "ArrowUp", bubbles: true }));
    await host.updateComplete;
    expect(rows().find((node) => optionOf(node).tabIndex === 0)?.item?.id).toBe("item-23");

    view.dispatchEvent(new KeyboardEvent("keydown", { key: "Home", bubbles: true }));
    await host.updateComplete;
    expect(rows().find((node) => optionOf(node).tabIndex === 0)?.item?.id).toBe("item-01");
  });

  it("announces the empty state when a filter hides every row", async () => {
    const input = host.shadowRoot!.querySelector<HTMLInputElement>(".filter")!;
    input.value = "zzz-no-match";
    input.dispatchEvent(new Event("input", { bubbles: true, composed: true }));
    await host.updateComplete;

    expect(rows()).toHaveLength(0);
    expect(liveText()).toContain("No items match");
    expect(viewport().getAttribute("aria-busy")).toBe("false");
  });
});
