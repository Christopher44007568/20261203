# 20261203

Repository initialized for 20261203.

## 布局记忆器（Layout Memory）

跨断点 / 容器尺寸变化的布局记忆组件，Web Components + TypeScript 实现，所有配置保存在本地 `localStorage`。

### 能力

- **双维断点**：视口断点（matchMedia）+ 容器断点（ResizeObserver），嵌套在可缩宽容器中时按容器宽度判定，模拟跨设备体验。
- **记忆内容**：每个断点独立保存面板尺寸、折叠状态、顺序、嵌套滚动位置与用户缩放倍率；默认布局来自 HTML 属性，用户定制分层覆盖。
- **焦点安全**：面板隐藏时加 `inert` + `hidden` 移出 Tab 序列；横竖屏切换、浏览器缩放、断点翻转后若焦点落在隐藏区，自动撤离到第一个可见可聚焦元素，且 `preventScroll` + 滚动偏移恢复保证嵌套滚动位置不被打乱。
- **隔离重置**：`resetBreakpoint(id)` 只清除该断点的存储键，其他断点记忆不受影响。

### 使用

```html
<script type="module" src="dist/index.js"></script>
<lm-layout layout-id="app">
  <lm-panel name="nav" size="22" hide-below="sm">…</lm-panel>
  <lm-panel name="main" size="56">…</lm-panel>
  <lm-panel name="aside" size="22" hide-below="md">…</lm-panel>
</lm-layout>
```

API：`resetBreakpoint(id?)`、`resetAll()`、`setZoom(factor)`、`activeBreakpoint`；
事件：`lm-breakpoint-change`、`lm-layout-applied`、`lm-layout-reset`。
自定义断点：`<lm-layout breakpoints="xs:0,sm:600,md:900,lg:1200">`。

### 开发

```sh
npm install   # 若代理失效：env -u http_proxy -u https_proxy npm install
npm run build # 编译到 dist/
npm test      # 单元测试（node:test + jsdom）
```

演示：`demo/index.html`（本地静态服务打开，如 `npx serve .`）。
