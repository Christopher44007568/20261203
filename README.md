# RouteGuard · Svelte + TypeScript 路由级错误恢复

一个基于 **Svelte 5（runes）+ TypeScript + Vite** 的路由级错误恢复演示应用。
它把路由加载过程中的故障显式分类为 **模块加载失败 / 权限不足 / 资源缺失 / 未知异常**，
在保留页面框架（页头导航、页脚）的前提下渲染可访问的错误面板，并提供
**重试（只刷新失败模块）、回退、回到首页** 三条恢复路径；重试有连续次数上限，
错误离开后的焦点与浏览器历史行为经过单元测试与真实 Chrome 冒烟验证。

## 演示场景

启动后访问首页（`/`），所有场景均可从首页卡片进入：

| 路由 | 故障类别 | 行为 |
| --- | --- | --- |
| `/` | — | 首页与四类错误说明 |
| `/dashboard` | — | 正常懒加载路由 + 异步数据（对照） |
| `/projects`、`/projects/42` | — | 项目列表 / 详情 |
| `/projects/999` | `not-found`（404） | loader 抛出 `ResourceNotFoundError` |
| `/admin` | `forbidden`（403） | 默认访客身份被拒；页头切到「管理员」后重试即恢复 |
| `/lab/module-retry` | `module-load` | 前 2 次模块加载注入 `ChunkLoadError`，第 3 次重试成功 |
| `/lab/module-stuck` | `module-load` | 模块始终失败；3 次重试后封顶，出现「重新加载整个应用」 |
| `/lab/unknown` | `unknown` | 首次 loader 抛出无特征异常，重试一次恢复 |
| `/lab` | — | 故障演练索引 |
| 任意未匹配路径 | `not-found` | 路由表未命中，直接渲染 404 面板 |

## 核心设计

- **错误分类**：`src/lib/errors/classify.ts` 识别错误名（`ChunkLoadError`）、
  浏览器动态导入消息（Chrome/Firefox/Safari）、HTTP 状态码（含 `response`/`cause` 链）
  与中英文特征文案，统一包装为带 `kind` 的 `RouteError`。
- **路由流水线**：`src/lib/router/router.svelte.ts` 以状态机管理
  `loading → ready | error`。每个路由的页面组件都通过 `loadComponent()` 动态 `import()`
  （Vite 按路由切 chunk），可选 `load()` 阶段处理数据与鉴权。
- **重试只刷新失败模块**：重试重新执行当前路由的 `loadComponent()` 与 `load()`，
  `AppShell`（`<header>`/`<nav>`/`<footer>`）始终挂载；冒烟测试用 DOM 标记验证外壳节点未重建。
- **连续失败不循环**：`src/lib/recovery/retryPolicy.ts` 的 `RetryBudget` 限定
  同一轮导航最多手动重试 3 次；新导航（进入 / push / popstate）自动重置预算；
  重试进行中由状态守卫 + `aria-disabled` 防重复触发；封顶后停止重试并提供
  `window.location.reload()` 的整应用恢复。
- **浏览器历史**：使用 History API，错误路由就是当前 history entry，错误本身不入额外栈；
  「回退」调用 `history.back()`（无历史时安全导航到 `/`），「回到首页」使用 `pushState`；
  `popstate` 由路由器订阅并加载对应位置。
- **焦点管理**：错误面板挂载即聚焦根节点（`tabindex="-1"` + `role="alert"`）；
  重试成功 / 路由就绪后焦点回到 `#main-content`；重试封顶时焦点移到「重新加载整个应用」；
  页内链接点击时立即把焦点迁入主内容区，避免焦点落在已卸载节点。

## 目录结构

```
src/
  lib/errors/          # ErrorKind、RouteError 类型与 classifyError 分类器
  lib/router/          # History 适配器（浏览器/内存）、路径匹配、Router 状态机
  lib/recovery/        # RetryBudget 重试上限
  lib/a11y/focus.ts    # 焦点辅助
  lib/demo/            # 演示数据、响应式身份、故障注入加载器
  lib/routes.ts        # 路由注册表（懒加载 + loader）
  components/          # AppShell、ErrorPanel、RouteLoading、NavLink、RouteLink、Icon
  routes/              # 各路由页面（独立 chunk）
  App.svelte           # 状态机 → 外壳 / 加载 / 错误面板 / 页面 的装配
scripts/browser-smoke.mjs  # puppeteer-core + 本机 Chrome 的 31 项端到端检查
```

## 运行

```bash
npm install
npm run dev        # 开发服务器（127.0.0.1，端口被占用时 Vite 自动顺延）
npm run build      # svelte-check 类型检查 + 生产构建（按路由切分 chunk）
npm run preview    # 预览 dist
npm test           # Vitest：分类器 / 重试预算 / 路由状态机 / ErrorPanel / App 集成，共 36 项
npm run smoke      # 构建后启动 preview，用本机 Chrome 跑 scripts/browser-smoke.mjs（31 项）
```

冒烟脚本自动探测 Puppeteer 缓存中的 Chrome（也可用 `CHROME_PATH` 指定），
默认在 `127.0.0.1:4317` 自启 `vite preview`；设置 `BASE_URL` 可指向已运行的服务器
（例如 dev server）。

## 接入真实业务

1. 在 `src/lib/routes.ts` 中用真实的 `() => import('./routes/X.svelte')` 与数据 `load` 替换演示路由；
2. 后端错误抛出带 `status` 的错误或 `ForbiddenError` / `ResourceNotFoundError`，分类器即可直接工作；
3. 生产环境遇到发版导致的旧 chunk 失效时，模块加载失败面板的重试会重新 `import()`；
   若持续失败，封顶后的「重新加载整个应用」等价于标准的 `location.reload()` 兜底。
