// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { LiveAnnouncer } from "../src/list/announcer.js";

describe("LiveAnnouncer", () => {
  it("coalesces multiple announces in one tick into the final message", async () => {
    const region = document.createElement("div");
    const announcer = new LiveAnnouncer();
    announcer.announce("first");
    announcer.announce("second");
    announcer.announce("final");
    announcer.attach(region);
    await Promise.resolve();

    expect(region.textContent).toBe("final");
  });

  it("re-announces identical messages by clearing the region first", async () => {
    const region = document.createElement("div");
    const announcer = new LiveAnnouncer();
    announcer.attach(region);
    announcer.announce("same");
    await Promise.resolve();
    announcer.announce("same");
    await Promise.resolve();

    expect(region.textContent).toBe("same");
  });

  it("queues messages until a region is attached", async () => {
    const announcer = new LiveAnnouncer();
    announcer.announce("queued");
    await Promise.resolve();
    const region = document.createElement("div");
    announcer.attach(region);
    expect(region.textContent).toBe("queued");
  });
});
