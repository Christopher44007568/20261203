# Fieldnotes：焦点与滚动恢复

Svelte 5 + TypeScript + Vite 构建的多页面阅读应用。它区分首次进入、站内跳转和浏览器后退，
并在异步内容插入时通过稳定锚点保持阅读位置。

## 运行

```bash
npm install
npm run dev
```

```bash
npm run check
npm run build
```

静态部署时请把未知路径回退到 `index.html`，使 `/stories`、`/stories/:id` 等地址可以直接访问。

## 页面

- `/`：首页与编辑推荐
- `/stories`：带搜索、主题筛选和已读状态的 32 条长列表
- `/stories/:id`：故事详情
- `/system`：恢复系统的实时状态与规则说明

## 恢复规则

- **首次进入**：没有站内快照时回到页面顶部，并将焦点放到 `[data-page-heading]` 主标题。
- **站内跳转**：保存当前历史项的滚动、锚点和焦点，再 `pushState` 新页面；新页面聚焦主标题。
- **浏览器后退/前进**：根据 `popstate` 目标历史项恢复快照。后退先恢复触发链接焦点，再对齐滚动锚点。
- **异步锚点**：保存 `data-scroll-anchor` 元素的 id 和视口偏移。恢复后逐帧校正布局位移；
  滚轮、触摸或键盘滚动会立即终止校正，避免与用户争夺页面。
- **列表状态**：筛选条件、搜索词和已读记录保存在 `sessionStorage`。

浏览器原生滚动恢复已关闭（`history.scrollRestoration = 'manual'`），并禁用 CSS
`overflow-anchor`，由应用统一控制恢复行为。

## 核心文件

- `src/lib/navigation.ts`：历史记录模型、`pushState`、`popstate`、焦点调度
- `src/lib/scroll.ts`：锚点采集、异步等待、逐帧校正
- `src/lib/router.ts`：路径解析与路由 store
- `src/pages/StoriesPage.svelte`：长列表、筛选状态和异步内容插入

## 端到端验证

先启动开发服务器，再运行：

```bash
npx playwright install chromium
npm run verify
```

脚本会验证首次进入的主标题焦点、列表到详情的站内跳转、后退焦点恢复，以及异步内容插入后的
锚点漂移（容差 2px）。
