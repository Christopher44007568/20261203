# 拾迹 · Filter Trail

基于 Vue 3 + TypeScript 的跨条件浏览历史管理示例。项目使用 Vite 构建，历史记录保存在浏览器 `localStorage` 中。

## 运行

```bash
npm install
npm run dev
```

生产构建与测试：

```bash
npm run build
npm test
```

## 交互能力

- 搜索、领域、风格、收藏与排序条件可组合，结果即时更新。
- 筛选变化经过 380ms 防抖后写入历史；同一筛选在 2.4 秒内的连续调整会合并到同一节点。
- 完全相同的筛选快照会定位到已有历史，不会重复创建。
- 支持后退/前进（`Alt + ←` / `Alt + →`），恢复筛选条件与当时的滚动位置。
- 历史抽屉支持逐条删除、勾选批量删除和二次确认清空；这些操作不会改动当前页面内容。
- 勾选两条历史后可逐字段比较筛选差异，也可直接前往任一入口。

核心去重、合并、游标与对比逻辑位于 `src/lib/filterHistory.ts`，对应测试位于 `src/lib/filterHistory.test.ts`。
