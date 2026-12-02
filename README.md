# multi-tab-bar

可滚动、可重排、可固定、可批量关闭的多标签栏。Web Components + TypeScript，零运行时依赖。

## 快速开始

```bash
npm install
npm run serve   # 构建并启动 http://localhost:8080
npm test        # 构建并运行冒烟测试
```

## 功能

- **滚动**：溢出时出现左右滚动按钮，鼠标滚轮横向滚动，激活标签自动滚入视野。
- **重排**：Pointer 拖拽，拖到滚动边界自动滚动，插入指示线按各标签中点精确定位；固定/普通标签分区互不越界。
- **固定**：双击或 `togglePin()` 切换；固定标签排在最前、无关闭按钮，关闭需确认，批量关闭始终跳过。
- **批量关闭**：`closeOthers / closeToRight / closeUnpinned / closeAll`，含未保存标签时一次确认。
- **超长标题**：省略号截断 + 原生 tooltip。
- **未保存**：蓝点标记，悬停变为关闭按钮，关闭需确认。
- **键盘**：`←/→` 移动焦点，`Enter` 激活，`Ctrl+←/→` 移动标签，`Delete`/`Ctrl+W` 关闭，`Home/End` 跳转，`Ctrl+Z` 撤销重排。
- **撤销**：重排（拖拽或键盘）后可通过 toast、`Ctrl+Z` 或 `undoReorder()` 一次撤销，同时恢复活动标签与滚动位置。

## 用法

```html
<script type="module" src="./dist/tab-bar.js"></script>
<multi-tab-bar id="bar"></multi-tab-bar>
<script>
  bar.tabs = [
    { id: 'a', title: '首页', pinned: true },
    { id: 'b', title: '未保存的文档', dirty: true },
  ];
  bar.activeId = 'a';
  bar.addEventListener('tab-reorder', (e) => console.log(e.detail));
</script>
```

## API 摘要

- 属性：`tabs: TabItem[]`、`activeId: string | null`、`canUndoReorder: boolean`
- 方法：`addTab / updateTab / activateTab / closeTab / togglePin / scrollTabIntoView / undoReorder` 与四个批量关闭方法
- 事件：`tab-activate`、`tab-close`（可取消）、`tab-reorder`、`tab-reorder-undo`、`tab-pin`、`tabs-batch-close`（可取消）

## 结构

- `src/tab-bar.ts` — 主组件 `<multi-tab-bar>`
- `src/confirm-dialog.ts` — 确认对话框 `<tab-confirm>`
- `src/styles.ts` — 组件样式（CSS 变量可定制主题）
- `src/types.ts` — 公共类型
- `index.html` + `src/demo.ts` — 演示页
- `test/smoke.mjs` — 基于 happy-dom 的冒烟测试
