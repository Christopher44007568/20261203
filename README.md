# 可调整大小的多面板工作区（Web Components + TypeScript）

零框架依赖的可拆分面板工作区，基于原生 Custom Elements、Shadow DOM 和
TypeScript 实现。

## 功能

- **多面板布局**：`<split-workspace>` + 多个 `<split-panel>`，自动在相邻面板
  之间插入 `<split-divider>` 分隔条，支持水平与垂直方向，并可嵌套。
- **拖拽调宽**：Pointer Events 实现，同时支持鼠标、触摸与触控笔；拖动期间
  禁止文本选中，`setPointerCapture` 保证拖出分隔条也不丢事件。
- **键盘可调（可访问性）**：分隔条是可聚焦的 `role="separator"`，方向键
  微调 16px、`Shift + 方向键` 大步 48px、`Home/End` 直达最小尺寸边界；
  带 `aria-orientation`、`aria-label`（相邻面板名称）和实时
  `aria-valuetext`（两侧像素宽度），焦点有清晰可见的 focus-visible 样式。
- **最小尺寸**：每个面板通过 `min-size` 声明最小值；分隔条拖动和键盘调整
  都会被钳制在双方最小值内。
- **窄容器滚动而非重叠**：工作区给轨道设置显式最小主尺寸（各面板最小值 +
  分隔条之和）。容器小于该尺寸时，宿主 `overflow: auto` 出现滚动条，面板
  保持最小宽度，绝不重叠或被压坏。
- **双击复位**：双击分隔条只让相邻两个面板均分；`resetLayout()` 可复位
  全部面板。
- **布局保存**：`auto-save` 或调用 `save()` 将布局（含版本号、方向、面板
  像素尺寸）写入 `localStorage`，下次加载自动恢复；恢复时按当前容器重新
  调和最小值。数据损坏或面板不匹配时安全回退到默认均分布局。
- **RTL 与减弱动画**：水平方向自动适配 `dir="rtl"`；尊重
  `prefers-reduced-motion`。

## 快速开始

```bash
npm install
npm run dev       # 本地演示
npm test          # vitest 单元/组件测试（42 个用例）
npm run build     # 类型检查 + 库构建 (dist) + 演示构建 (dist-demo)
npm run preview   # 预览构建后的演示页
npm run e2e       # Playwright/Chromium 真实浏览器冒烟测试（17 项断言）
```

## 用法

```html
<split-workspace id="main" storage-key="main-layout" auto-save>
  <split-panel name="explorer" label="资源管理器" min-size="180">…</split-panel>
  <split-panel name="editor" label="编辑器" min-size="240">…</split-panel>
  <split-panel name="inspector" label="检查器" min-size="200">…</split-panel>
</split-workspace>
```

```ts
import { SplitWorkspace } from './src/index.js';

const workspace = document.querySelector<SplitWorkspace>('#main')!;
workspace.save();          // 手动保存
workspace.load();          // 手动恢复
workspace.resetLayout();   // 全部均分
workspace.clearSavedLayout();
workspace.setOrientation('vertical');

workspace.addEventListener('split-layout-change', (event) => {
  console.log(event.detail); // { orientation, panels: [{ id, size, minSize }] }
});
```

### 属性与 API

| 元素 | 属性 | 说明 |
| --- | --- | --- |
| `split-workspace` | `orientation` | `horizontal`（默认）/ `vertical` |
| | `storage-key` | localStorage 键名；设为 `none` 禁用持久化，缺省用元素 `id` |
| | `auto-save` | 存在即自动保存（拖动结束、键盘调整后） |
| `split-panel` | `name` | 面板稳定标识，保存/恢复按此匹配 |
| | `label` | 无障碍名称，也用于分隔条 `aria-label` |
| | `min-size` | 主方向最小像素，默认 160 |

### 事件

- `split-layout-change`：布局变化（面板尺寸快照）。
- `split-layout-saved`：布局已写入 localStorage。
- `split-divider-reset-done`：双击复位了某一对相邻面板。
- `split-drag-start` / `split-drag-end`：拖拽生命周期。

## 目录结构

- `src/layout.ts`：纯函数布局算法（均分、相邻调整钳制、最小值调和、键盘步长）。
- `src/storage.ts`：带版本与校验的 localStorage 持久化。
- `src/split-panel.ts` / `src/split-divider.ts` / `src/split-workspace.ts`：
  三个 Custom Elements。
- `src/*.test.ts`：Vitest + happy-dom 测试。
- `scripts/e2e-smoke.mjs`：Playwright 驱动的真实 Chromium 端到端冒烟测试。
- `index.html` / `src/demo.ts` / `src/demo.css`：演示页，含嵌套垂直工作区
  和窄容器滚动场景。

## 设计要点：为什么窄窗口是滚动而不是重叠

1. 面板使用 `flex: 0 0 auto` + 显式像素宽度，不会被 flex 压缩到最小值以下。
2. 轨道的 `min-width`（水平）/ `min-height`（垂直）由 JS 实时计算为
   `sum(面板 min-size) + 分隔条厚度`。
3. 宿主工作区 `overflow: auto`，当自身主尺寸小于轨道最小尺寸时出现明确
   滚动条，面板内容保持完整、互不重叠。
