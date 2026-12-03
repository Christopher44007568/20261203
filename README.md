# Notes in flux

Lit + TypeScript 虚拟瀑布流实验：多列布局、DOM 高度实时测量、虚拟渲染、滚动懒加载，以及变更布局时保持当前可视锚点。

## 运行

```bash
npm install
npm run dev
```

打开 `http://localhost:4173`。

## 验收路径

1. 点击「定位中部」进入列表中部。
2. 点击「上方插入 3 条」。当前锚点卡片的屏幕 Y 坐标应保持不变，滚动位置自动补偿。
3. 点击「改变卡片高度」或切换 2/3/4 列，锚点同样保持。
4. 右侧「列高统计」显示每列的精确底部位置与条目数；`data-column-height`、`data-item-count`、`data-checksum` 可直接核对。

页面公开 `window.fluxMasonry.getDiagnostics()`，返回列高、列内条目数、内容高度、锚点偏移、滚动补偿与重排版本号。

## 测试

```bash
npm test        # 布局、虚拟区间与锚点补偿纯函数
npm run test:e2e # Playwright 交互验收
npm run build
```

如本机缺少 Playwright 浏览器，先运行 `npx playwright install chromium`。

## 结构

- `src/layout.ts`：纯函数瀑布布局、可视区间筛选、锚点捕获与滚动补偿。
- `src/flux-app.ts`：串行重排队列、粘性锚点、懒加载和统计面板。
- `src/note-card.ts`：卡片渲染与 `ResizeObserver` 高度上报。
- `src/data.ts`：确定性的演示数据与上方插入数据。
