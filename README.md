# 异步内容加载：骨架屏 · 延迟占位 · 渐进替换

基于 **Web Components + TypeScript** 的异步内容面板，覆盖加载中、分片到达、
错误与重试全流程，保证标题、按钮和列表在数据到达前后布局稳定。

## 运行

```bash
npm install
npm run dev        # 本地演示
npm test           # Vitest 单元/组件测试（16 个用例）
npm run build      # 类型检查 + 生产构建
```

## 目录结构

- `src/core/load-controller.ts` — 加载状态机，控制骨架延迟出现与最短展示时长。
- `src/core/scroll-anchor.ts` — DOM 变更前后的滚动锚点捕获/恢复。
- `src/components/ui-skeleton.ts` — 通用骨架块（`ui-skeleton`）。
- `src/components/async-article.ts` — 业务面板（`async-article`），含标题、列表、错误框架与重试。
- `src/api/mock-article-api.ts` — 可控模拟数据源：快速/慢速、首次失败、分片中断。
- `tests/` — 状态机、滚动锚点、组件集成测试。

## 关键设计

### 1. 骨架不闪烁（`LoadController`）

- `skeleton-delay`（默认 200ms）内返回：骨架动画从未激活，直接进入终态。
- 骨架一旦出现，至少展示 `min-skeleton`（默认 400ms）再切换，避免慢加载下一闪而过。
- 成功与错误共用同一套防抖时序；每次 `start()` 生成新的请求代号，
  旧请求的 `resolve/reject` 自动失效，重试无竞态。

### 2. 布局稳定（CLS = 0）

- 标题始终是同一个 `<h2>`，只在内部骨架节点与文本节点间切换，
  重试不会重复插入标题。
- 列表预先渲染固定数量、固定最小高度的骨架行；数据到达时**在同一 `<li>` 上
  就地替换内容**，行的几何尺寸不变。
- 错误面板是预留的固定区域，错误态保留标题与列表外框，仅停止动画并展示
  可操作的重试按钮。

### 3. 渐进替换

- 数据源通过 `onItem` 分片回调逐条推送，组件按槽位（`data-slot`）顺序水合。
- 终态 `payload.items` 用于幂等补齐：未走分片回调也能完整渲染；
  最短展示期内保留最后一个骨架槽，提交时再收尾。

### 4. 滚动锚点保持

- 每次加载前捕获视口内锚点元素相对滚动容器的偏移，并记录其槽位标识。
- DOM 替换后按槽位找回等价节点，计算偏移差并补偿 `scrollTop`，
  重试成功后滚动位置不丢失。

## 组件用法

```ts
import { defineAsyncArticle } from "./components/async-article.js";
import { createMockStreamFetcher } from "./api/mock-article-api.js";

defineAsyncArticle();

const panel = document.querySelector("async-article")!;
panel.setFetcher(createMockStreamFetcher({ totalDelayMs: 1800, itemCount: 6 }));
```

```html
<async-article rows="6" skeleton-delay="200" min-skeleton="450"></async-article>
```

事件：`article:item`（分片到达）、`article:success`、`article:error`。
