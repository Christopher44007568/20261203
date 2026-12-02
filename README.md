# 异步竞态协调器（Vue 3 + TypeScript）

跨多个查询组件的异步竞态协调演示：快速切换筛选条件时自动取消同组旧请求，
每个查询区域保留独立加载 / 成功 / 失败状态，过期响应永远只能被拦截、不能写入所属区域；
页面隐藏、恢复与手动重试场景下同样保证不使用过期响应。接口全部由本地延迟模拟器提供。

## 功能一览

- **逐组世代令牌（epoch）+ AbortController**：每个区域（`products` / `orders` / `stats`）维护单调递增世代号与独立控制器；新请求发起、显式取消、页面暂停都会推进世代并中止旧请求。
- **落库前双重守卫**：响应返回时同时校验 `runId === 当前 epoch` 与当前控制器身份，任一不满足即记为过期拦截，只更新计数与事件流，绝不修改数据 / 状态。
- **区域隔离**：协调器的所有状态变更严格限定在发起请求的 `group id` 内，A 组的迟到结果不可能更新 B 组界面。
- **独立加载状态**：三张查询卡片各自拥有 `idle / loading / success / error` 状态、世代号、在途请求号、已应用 / 拦截 / 取消计数；刷新时保留上次成功数据并显示进度条与半透明旧内容。
- **页面生命周期**：监听 `visibilitychange` / `pagehide` / `pageshow`。隐藏时中止全部在途请求并作废所有旧世代；恢复可见后按各组最新参数自动重放。工具栏提供「模拟隐藏 → 恢复」按钮便于无切标签页时验证。
- **手动重试**：卡片级「重试 / 取消请求」与工具栏「全部重试」；重试开启新世代，重试前的旧请求晚到一律被守卫丢弃。
- **本地延迟模拟器**：稳定哈希决定的参数相关延迟（旧条件可能比新条件更慢，真实复现乱序）、可切换 `0–120ms / 260–980ms / 900–2400ms` 三档、支持 `AbortSignal` 取消、可注入 500 故障用于验证错误与重试恢复。
- **可观测性**：全局统计芯片 + 彩色实时事件流（发起 / 取消 / 落库 / 拦截 / 失败 / 重试 / 生命周期）+ 内置 6 项确定性竞态自检面板。
- **验证**：`vitest` 8 个用例（协调器 6 个确定性场景 + 快照副本 / 订阅 / 真实模拟器乱序 / abort，以及 3 个挂载真实 `App` 的 jsdom 全链路用例）；`vue-tsc` 严格类型检查与生产构建通过；另用 Playwright + Chromium 完成真实浏览器交互与截图验证。

## 快速开始

```bash
npm install
npm run dev      # 启动 Vite 开发服务器（默认 http://127.0.0.1:5173）
npm test        # 运行 Vitest 测试（含 jsdom 全链路冒烟）
npm run typecheck
npm run build   # vue-tsc --noEmit && vite build，产物在 dist/
npm run preview # 预览生产构建
```

> 若环境中配置了不可达的代理变量导致 npm 安装失败，可在命令前去除代理：
> `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY -u all_proxy -u ALL_PROXY npm install`

## 页面操作指引

1. 首屏三个区域自动加载，自检面板应显示 `6/6 通过`，事件流记录三次发起与落库。
2. 在任一卡片快速输入 / 切换筛选，或点击工具栏「极速切换演示」（三组件以 ~110ms 间隔连续切换条件），观察卡片顶部进度条、世代计数与事件流中的 `中止` / `结算被丢弃` / `已拦截` 记录。默认「常规」延迟下演示可稳定产生十余次取消与拦截。
3. 切换到其他浏览器标签页再切回（或点击「模拟隐藏 → 恢复」），观察黑色生命周期横幅、世代号推进与恢复后的自动重放。
4. 打开「故障注入（接口 500）」，在任一卡片点击「重试」：卡片进入失败态但保留上次数据与错误条；关闭故障后再点「重试」即恢复成功。
5. 切换「高延迟」档位后再做极速切换，竞态与取消现象最密集。

## 架构与文件结构

```
src/
├── api/
│   ├── types.ts          # 接口参数 / 结果 / 延迟档位类型
│   └── simulator.ts      # 本地延迟模拟器：确定性数据、参数相关延迟、AbortSignal、故障注入
├── coordinator/
│   ├── types.ts          # GroupSnapshot / CoordinatorEvent / RunOutcome 等类型
│   ├── QueryCoordinator.ts  # 框架无关的竞态协调器核心（世代守卫 + 取消 + 事件总线 + 页面生命周期）
│   ├── injection.ts      # Vue provide/inject 键
│   ├── useQueryGroup.ts  # 组合式绑定：把一个查询组件挂到独立 group，暴露 state/run/retry/cancel
│   └── selfCheck.ts      # 6 个 Deferred 驱动的确定性竞态自检（页面与 vitest 共用）
├── components/
│   ├── App 根组件在 src/App.vue
│   ├── QueryPanel.vue    # 通用卡片外壳：状态徽章、世代计数、进度条、加载/错误/刷新态、重试/取消
│   ├── ProductQuery.vue  # 区域 1：商品搜索（关键词 + 类目）， expose fastSwitch()
│   ├── OrderQuery.vue    # 区域 2：订单查询（关键词 + 状态），expose fastSwitch()
│   ├── StatsQuery.vue    # 区域 3：经营看板（区间 + 指标卡 + CSS 柱状图），expose fastSwitch()
│   ├── CategoryGlyph.vue  # 商品类目 SVG 图标
│   ├── EventLog.vue      # 暗色实时事件流（自动滚动、可清空）
│   └── SelfCheckPanel.vue# 自检结果面板
├── utils/async.ts        # Deferred / wait / isAbortError
├── App.vue               # 创建并 provide 唯一协调器、全局工具栏、统计芯片、生命周期横幅、布局
├── main.ts
└── styles.css
tests/
├── coordinator.test.ts   # 协调器核心 + 模拟器集成测试（node 环境）
└── app.smoke.test.ts     # 挂载真实 App 的 jsdom 全链路测试（切换演示 / 故障重试 / 隐藏恢复）
```

## 竞态保证的核心逻辑

`QueryCoordinator.run(groupId, params, fetcher)` 的关键流程：

```ts
const runId = (snapshot.epoch += 1)      // 同组新世代
if (runtime.controller) runtime.controller.abort()  // 仅中止同组旧请求
const controller = new AbortController()
runtime.controller = controller
// ... 进入 loading，推送快照与 run-start 事件
try {
  const data = await fetcher(params, controller.signal)
  // 过期守卫：世代或控制器身份任一不符，绝不落库
  if (runId !== snapshot.epoch || runtime.controller !== controller) {
    snapshot.staleRejectedCount += 1
    emit('run-stale', ...)
    return { status: 'stale', runId, data }
  }
  snapshot.data = data                     // 只写回本 group 的快照
  snapshot.status = 'success'
} catch (error) {
  if (runId !== snapshot.epoch || runtime.controller !== controller) {
    // 旧请求的中止 / 失败结算同样丢弃
    return { status: 'stale', runId, error }
  }
  snapshot.status = 'error'                // 仅当前世代的失败才展示错误
}
```

- **快速切换**：每次条件变化都触发 `run`，旧请求的 `AbortSignal` 被触发，模拟器清除定时器并 reject；即使查询函数不响应 abort（或响应已在事件队列中），世代守卫仍会拦截晚到结果。
- **页面隐藏**：`pause()` 中止全部控制器、逐组推进 epoch 并把 loading 态回退为 `success`（保留数据）/ `idle`；隐藏期间到达的任何结算都因世代不符被丢弃。
- **页面恢复**：`resume()` 对所有有历史参数的组用最新参数重新 `run`；恢复动作本身又推进一次世代，双重保险。
- **手动重试**：卡片重试调用 `coordinator.retry(id)`，以 `snapshot.params`（最近一次条件）重放；与切换条件走完全相同的世代路径。
- **区域隔离**：世代、控制器、快照、监听器全部按 `groupId` 存放在独立 `GroupRuntime` 中；`emitSnapshot` 也只通知该组订阅者。

## 测试与验证

- `npm test`：8 个测试全部通过，覆盖同组连续切换乱序、跨组隔离、显式取消、重试优先、隐藏 / 恢复重放、AbortSignal 传递、模拟器取消与真实快速切换集成，以及真实 Vue 应用的三条交互链路。
- `npm run build`：`vue-tsc` 严格模式无类型错误，Vite 产物构建成功。
- 真实浏览器（Chromium + Playwright）人工脚本验证：默认延迟下一次「极速切换演示」产生 17 次取消与 17 次过期拦截，最终三组均回到最新条件的成功态；模拟隐藏 / 恢复、故障注入后保留旧数据并可重试恢复、390px 移动端布局均正常，控制台无错误。
