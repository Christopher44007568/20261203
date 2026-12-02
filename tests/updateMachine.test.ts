import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  initialUpdateState,
  isVersionConsistent,
  shouldPrompt,
  updateReducer,
  type UpdateState,
} from "../src/pwa/updateMachine.ts";

const waiting: UpdateState = {
  phase: "waiting",
  version: "1.0.1+abc123",
  error: null,
};

describe("updateReducer", () => {
  it("缓存完成进入等待激活", () => {
    let state = updateReducer(initialUpdateState, {
      type: "CACHED",
      version: "1.0.1+abc123",
    });
    assert.equal(state.phase, "cached");
    state = updateReducer(state, { type: "WAITING", version: "1.0.1+abc123" });
    assert.equal(state.phase, "waiting");
  });

  it("等待激活时不被轮询打断", () => {
    assert.equal(updateReducer(waiting, { type: "CHECK_START" }), waiting);
    assert.equal(updateReducer(waiting, { type: "UP_TO_DATE" }), waiting);
  });

  it("失败保留版本与错误信息", () => {
    const state = updateReducer(waiting, {
      type: "FAILED",
      error: "网络错误",
    });
    assert.equal(state.phase, "failed");
    assert.equal(state.error, "网络错误");
    assert.equal(state.version, "1.0.1+abc123");
  });

  it("仅等待/缓存状态可激活", () => {
    assert.equal(
      updateReducer(initialUpdateState, { type: "ACTIVATE" }).phase,
      "idle",
    );
    assert.equal(updateReducer(waiting, { type: "ACTIVATE" }).phase, "activating");
  });
});

describe("shouldPrompt", () => {
  it("等待激活且未忽略时弹窗", () => {
    assert.equal(shouldPrompt(waiting, null), true);
  });

  it("点击稍后更新后同版本不再弹窗", () => {
    assert.equal(shouldPrompt(waiting, "1.0.1+abc123"), false);
  });

  it("出现更新版本时重新弹窗", () => {
    assert.equal(shouldPrompt(waiting, "1.0.0+old000"), true);
  });

  it("激活中与空闲时不弹窗", () => {
    assert.equal(shouldPrompt({ ...waiting, phase: "activating" }, null), false);
    assert.equal(shouldPrompt(initialUpdateState, null), false);
  });

  it("失败状态始终提示以便重试", () => {
    const failed: UpdateState = {
      phase: "failed",
      version: "1.0.1+abc123",
      error: "x",
    };
    assert.equal(shouldPrompt(failed, "1.0.1+abc123"), true);
  });
});

describe("isVersionConsistent", () => {
  it("客户端版本与清单一致才算更新完成", () => {
    assert.equal(isVersionConsistent("1.0.1+a", "1.0.1+a"), true);
    assert.equal(isVersionConsistent("1.0.0+b", "1.0.1+a"), false);
    assert.equal(isVersionConsistent("1.0.1+a", null), false);
  });
});
