# Lit 长列表滚动锚点

基于 **Lit 3 + TypeScript + Vite** 的长列表演示，解决异步数据变更下的滚动位置保持问题。

## 能力

- 可视区上方异步插入多条记录后，当前可视内容不跳动
- 异步删除条目 / 分组后保持锚点，锚点条目消失时自动回退
- 行高变化（展开折叠）时通过 `ResizeObserver` 实时补偿
- 列表页 → 详情页 → 返回，恢复原锚点与视口偏移（`sessionStorage` 持久化）
- 回退策略：目标条目存在则精确恢复；条目消失回退所属分组；分组也消失则回退到下标最近的存活分组

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5173
```

## 验证

```bash
npm run typecheck  # TypeScript 严格模式
npm run test       # Vitest 纯逻辑 + 组件冒烟测试（10 个）
npm run e2e        # Playwright 真实浏览器端到端测试（5 个，需先 npm run dev）
npm run build      # 生产构建
```

> E2E 运行前需在另一个终端启动 `npm run dev`；首次运行 Playwright 会自动下载 Chromium。

## 架构

- `src/anchor/types.ts`：锚点快照、扁平行等领域类型
- `src/anchor/anchor-logic.ts`：纯函数。`buildFlatRows` 展平分组数据，`resolveAnchor` 实现三级锚点解析，`computeRestoreScrollTop` 计算并夹紧目标 `scrollTop`
- `src/anchor/scroll-anchor-controller.ts`：Lit `ReactiveController`。滚动时捕获“首可见行 + 视口偏移”快照，渲染后恢复；`ResizeObserver` 对可视区上方的行高 delta 做反向补偿
- `src/store/feed-store.ts`：单例数据源，所有写操作带模拟延迟（异步插入 / 删除 / 展开）
- `src/state/view-state.ts`：跨页面切换的快照持久化
- `src/components/feed-list.ts`：列表组件，统一编排“捕获快照 → 发起异步变更 → 渲染后恢复”
- `src/components/detail-view.ts`、`src/app-root.ts`：hash 路由的详情页与根组件

## 关键设计

- 锚点快照只存稳定身份（`itemId` / `groupId` / 扁平下标）与视口偏移，不存像素位置，因此可跨异步更新与组件重建使用
- 渲染使用 `repeat` + 稳定 key，配合 `data-row-key` 让控制器按身份而非下标查找 DOM
- 滚动容器设置 `overflow-anchor: none`，关闭浏览器原生锚定，避免与自定义补偿叠加产生二次位移
- sticky 分组头的 `offsetTop` 不随滚动变化，捕获与上方判定均改用 `getBoundingClientRect` 视口坐标
