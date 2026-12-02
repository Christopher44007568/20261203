# 固定行 · 可展开编辑列表（Svelte 5 + TypeScript）

支持行内展开详情、多字段编辑、固定行置顶的高性能虚拟列表。滚动离开再返回时，
展开状态与未提交草稿完整恢复；编辑导致行高变化时滚动锚点零跳变；保存失败时
字段保持编辑态并展示具体错误。

## 运行

```bash
npm run dev      # 开发服务器
npm test         # vitest 单元/组件测试（18 个）
npm run check    # svelte-check 类型检查
npm run build    # 生产构建
node scripts/e2e-check.mjs   # 需先启动 dev server，真实 Chrome 的 10 项端到端校验
```

## 需求与实现对应

| 需求 | 实现 |
| --- | --- |
| 固定行 | `ListStore.pinnedRecords` 过滤出固定行，渲染在独立置顶区域，始终保留 DOM 与编辑态 |
| 展开详情 + 多字段编辑 | `RowCard.svelte` 详情区含标题、负责人、优先级、进度、备注 5 个字段，备注 textarea 自动撑高 |
| 滚动离开再返回恢复草稿/展开态 | 所有 UI 状态集中在 `ListStore`，防抖写入 `sessionStorage`（`persistence.ts`），构造时恢复 |
| 行高变化滚动锚点不跳变 | `VirtualScroller.measure` 基于 `ResizeObserver` 实测高度；变化行整体位于视口上方时按高度差补偿 `scrollTop`，视口内行则原生向下生长 |
| 保存失败保持编辑态 + 具体错误 | `api.ts` 区分字段校验错误（`ValidationError.fieldErrors`）与网络错误；失败不关闭编辑态，错误落到对应字段与行级横幅 |

## 关键设计

- **可变行高虚拟化**（`src/lib/virtualList.svelte.ts`）：按 id 维护实测高度表，
  上下 spacer 撑起总滚动高度，仅挂载视口 + overscan 内的行（120 行数据实测只挂载约 20 个 DOM）。
- **滚动锚定语义**与浏览器原生 `overflow-anchor` 一致：
  变化行在视口上方 → 补偿 `scrollTop`，锚点行视觉位置不变；在视口内/下方 → 不调整。
- **单一数据源**：记录与每行 UI 状态（展开、固定、编辑、草稿、错误）都在 `ListStore`，
  组件只做派生渲染，因此卸载重挂或刷新后状态可无损恢复。
- **状态载体使用普通对象/数组而非 `Map`**：Svelte 5 对 `Map` 的深度代理在 jsdom
  测试运行时下不派发更新，普通对象在浏览器与测试环境行为一致。

## 目录

```
src/lib/
  api.ts                    # 模拟保存 API（字段校验 / 服务端拒绝 / 偶发网络错误）
  data.ts                   # 示例数据与草稿工厂
  persistence.ts            # sessionStorage 持久化
  listStore.svelte.ts       # 列表状态中心（展开/固定/编辑/草稿/错误）
  virtualList.svelte.ts     # 可变行高虚拟引擎 + 滚动锚定补偿
  actions/measureRow.ts     # ResizeObserver 行高测量 action
  actions/autoResize.ts     # textarea 自动撑高 action
  components/VirtualList.svelte
  components/RowCard.svelte
```

## 手动验证建议

1. 展开任意行 → 编辑 → 在备注中输入大量换行文本，观察上方内容不跳动。
2. 滚动到列表中部，展开视口外的行并编辑，再滚回/刷新页面，草稿与展开态仍在。
3. 标题输入包含 `fail` 的文本点保存，可见字段级红色错误且输入框保留。
4. 点「固定」，该行置顶；刷新后仍位于固定区。
