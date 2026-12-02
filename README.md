# Prefetch Atlas

Vue 3 + TypeScript 实现的意图感知资源预取调度器。目标资源会同时评估可见性、悬停、键盘焦点与网络状态，只有在策略允许且意图持续足够久时才发起预取。

## 运行

```bash
npm install
npm run dev
npm test
npm run build
```

页面内的网络按钮可模拟 `省流`、`慢速 3G` 与 `离线` 状态。资源详情位于 `public/resources/`，通过真实 `fetch` 请求进入调度器。

## 策略

- 可见性：卡片至少 55% 可见，并持续 380ms。
- 悬停：指针持续停留 240ms；快速扫过会清除计时器。
- 键盘焦点：焦点保持 180ms。
- 网络：离线、Save Data、3G 或低于 1 Mbps 时不预取。
- 去重：相同 key 的并发请求合并；成功结果保留在缓存中。
- 取消：每个触发目标持有独立 owner；最后一个 owner 离开时调用 `AbortController.abort()`。
- 状态：取消后状态为 `cancelled`，界面回到待命，不显示错误占位或悬挂加载动画；迟到的响应不会覆盖取消状态。

核心实现：

- `src/prefetch/scheduler.ts`：去重、引用计数、取消与状态保护。
- `src/prefetch/network-policy.ts`：网络策略判定。
- `src/prefetch/usePrefetchIntent.ts`：可见性、悬停、焦点意图计时。
- `src/prefetch/runtime.ts`：浏览器网络监听、资源请求与演示状态。
- `src/components/PrefetchCard.vue`：触发交互与状态呈现。

## 测试

`tests/` 覆盖低数据阻断、并发去重、最后 owner 取消、迟到响应、网络收紧、真实失败、快速扫过、三类触发器和取消后无加载占位。

Repository initialized for 20261203.
