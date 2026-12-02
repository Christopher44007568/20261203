# Flowboard 任务看板

基于 Vue 3 + TypeScript + Vite 的多列任务看板。

## 功能

- 列内拖拽排序与跨列移动
- 每列独立容量限制，满列会自动拒绝新增任务
- 显式状态流转规则，拖拽期间用蓝色/红色区域提示可否放置
- 非法移动（规则禁止或容量已满）不修改数据，卡片返回原位
- 最近一次成功操作可撤销，支持工具栏按钮与 `Cmd/Ctrl + Z`
- 桌面端四列自适应，移动端切换为纵向排列

## 本地运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```
