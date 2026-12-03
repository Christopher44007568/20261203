# 本地数据适配器切换实验台（Lit + TypeScript）

一个从零实现的开发环境本地数据适配器演示：在 **固定样例 / 延迟响应 / 失败响应** 三种模式之间无缝切换，
验证「切换不刷新整页、在途操作明确处理、失败恢复后仅重试受影响区域、已完成操作不重复提交」等一致性不变量。

## 需求映射

| 需求 | 实现位置 | 行为 |
| --- | --- | --- |
| 三模适配器切换 | `src/adapter/local-data-adapter.ts`、`src/adapter/adapter-manager.ts`、`src/components/mode-switcher.ts` | `sample` 立即返回固定样例；`delay` 注入 200–3000ms 可调延迟；`fail` 延迟后抛出 `AdapterError` |
| 切换不刷新整页 | `src/state/store.ts` `setMode()` + Lit 组件树 | 纯状态切换；组件实例、表单草稿、筛选状态保留；浏览器冒烟用 JS 探针证明无导航 |
| 在途操作明确处理 | `AdapterManager` 代际 `AbortController` + `executeOp()` | 切换即 abort 旧代际；请求日志记 `aborted`；台账置 `canceled` 并回滚乐观更新；通知 + 行内/台账重试入口 |
| 状态一致 | `TaskStore` 单一状态源、纪元守卫、逆操作回滚、列表合并 | 区域加载用 epoch 防止旧响应覆盖；乐观更新失败按逆操作回滚；列表响应合并在途临时行 |
| 恢复仅重试受影响区域 | `recoverUnfinished()`、`retryErrorRegions()`、`loadRegion()` | 切回可用模式时只重放 `failed/canceled` 操作；区域只在 `error` 时定点重试；`succeeded` 永不重提 |
| 不重复提交已完成操作 | 操作幂等键 = `op.id` + 适配器幂等缓存 | 同一操作的所有重试复用同一键；适配器命中缓存返回首次结果并标记 `replayed`，不再次落地 |

## 快速开始

```bash
npm install        # 如本机代理不可用：env -u https_proxy -u http_proxy npm install
npm run dev        # http://127.0.0.1:5173
npm run build      # tsc --noEmit 严格类型检查 + vite build（输出 dist/）
npm run preview    # 预览构建产物 http://127.0.0.1:4173

npm run verify:logic   # Node 层不变量自检（tsx，无需浏览器）
npm run smoke:browser  # Playwright 真实浏览器剧本冒烟（自动查找本机缓存的 Chromium，无浏览器则跳过）
```

## 推荐手动验证剧本

1. 打开页面：默认「固定样例」，任务看板 5 条任务、活动流 4 条记录，调用日志全部成功。
2. 把延迟滑块调到约 600–1200ms，切到「延迟响应」：区域出现加载条/骨架屏，日志显示数百毫秒耗时。
3. 在延迟模式下用顶部表单新增任务（请求在途时），立刻切到「失败响应」：
   - 右上角通知说明取消了几个在途请求；
   - 操作台账中该操作变为「已取消」，显示原因与「重新提交此操作」；
   - 看板中的乐观新行被回滚，调用日志出现 `ABORTED / 取消` 记录。
4. 失败模式下再新增/勾选任务：两个数据区域显示「加载失败」与重试按钮；写操作台账记为「失败」并带 `[ADAPTER_FAILURE]` 错误码，乐观变更回滚；点区域「重试」只会再产生失败调用。
5. 切回「固定样例」：页面无刷新；两个区域自动重载；台账中失败/取消的操作按**同一幂等键**自动重试成功；
   此前已完成的操作尝试次数仍为 1、对应幂等键只有一条成功调用；任务数 = 5 条样例 + 恢复的新建任务。
6. 也可使用台账「重试全部未完成」、每个操作的「重试此操作」、模式栏「重试失败区域（N）」做不同粒度的恢复。

## 目录结构

```
src/
  adapter/
    types.ts              # 模式、实体、错误、DataAdapter 接口
    sample-data.ts        # 确定性固定样例
    call-log.ts           # 可订阅的适配器调用日志
    local-data-adapter.ts # 三模模拟：延迟/失败/中止/幂等缓存
    adapter-manager.ts    # 模式持有 + 代际 AbortController
  state/
    state-types.ts        # AppState / Region / OpRecord / Notice
    store.ts              # TaskStore：状态机、台账、乐观更新、恢复策略
    store-controller.ts   # Lit ReactiveController 桥接
  components/
    app-shell 由 src/app-shell.ts 组装
    mode-switcher.ts      # 三模卡片 + 延迟滑块 + 失败区域重试
    notice-stack.ts       # 全局通知
    task-board.ts         # 任务区域（筛选/骨架/错误/列表）
    task-composer.ts      # 新建表单（草稿为组件本地状态）
    task-item.ts          # 任务行：勾选/内联重命名/删除/行内重试
    activity-panel.ts     # 活动流第二数据区域
    operation-ledger.ts   # 操作台账与恢复入口
    call-log-panel.ts     # 适配器调用日志面板
  styles/ui.ts、styles/global.css
scripts/
  verify-logic.ts         # 逻辑不变量自检（npm run verify:logic）
  browser-smoke.mjs       # 浏览器端到端冒烟（npm run smoke:browser）
public/favicon.svg
```

## 设计要点

- **单一状态源**：所有 Lit 组件通过 `StoreController` 订阅同一个 `TaskStore` 快照，状态更新不可变、可追踪。
- **代际取消**：每次模式切换 abort 旧 `AbortController` 并新建代际；适配器在延迟等待与提交前检查信号，中止时不写入内部存储。
- **区域纪元守卫**：每个区域维护递增 epoch，过期响应直接丢弃，切换模式时旧加载不会覆盖新状态。
- **乐观更新 + 逆操作回滚**：写操作先改 UI，失败/取消时按“恢复原值/原位”回滚，多个并发操作的回滚互不覆盖。
- **幂等重试**：操作 id 即幂等键；适配器维护键 → 结果缓存，重试命中缓存时回放并标记 `replayed`。
- **最小恢复面**：自动恢复只选择 `failed/canceled` 台账操作；区域重试只针对 `error` 状态；已完成操作与就绪区域不产生新请求。

## 自检结果

- `npm run typecheck`（strict + noUnusedLocals）与 `npm run build` 通过。
- `npm run verify:logic` 连续多轮通过：覆盖首屏样例、在途取消、失败结算/回滚、区域定点重试、恢复后仅重试未完成项、已完成键不重复提交、适配器幂等回放。
- `npm run smoke:browser` 在本机缓存的 Chromium 中驱动真实点击剧本，24 项 DOM/Store 断言全部通过且无页面错误。
