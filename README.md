# 档案层级检索 TreeGrid（React + TypeScript）

面向档案检索场景的三级 TreeGrid：**卷宗 → 案卷 → 文件**。默认生成 **100,920** 个确定性档案节点
（120 卷宗 × 42 案卷 × 19 文件），全量数据下仅渲染可视区域内的行；支持关键字过滤并保留完整祖先路径、
完整键盘操作，以及筛选导致焦点节点隐藏时的“最近可见祖先”焦点迁移与无障碍播报。

## 功能

- **三级层级树表**：卷宗 / 案卷 / 文件，列含题名（层级缩进 + 展开箭头 + 层级徽章）、档号、形成单位、
  形成日期、密级、保管期限、页数；右侧详情面板展示选中节点的完整路径与元数据。
- **关键字过滤 + 祖先路径保留**：空格分隔多词条（AND，大小写不敏感），检索题名 / 档号 / 单位 / 日期 /
  密级 / 期限；命中节点与其全部祖先进入结果，命中片段以 `<mark>` 高亮，命中节点带“命中”标记。
- **十万节点虚拟滚动**：固定行高 38px，绝对定位行 + 视口切片 + overscan；底部状态栏实时显示虚拟窗口
  区间与实际挂载行元素数。展开全部 100,920 行时 DOM 中仍只有约 25–36 个行元素。
- **键盘可达**（WAI-ARIA `treegrid` 模式，roving tabindex）：
  - `↑` / `↓`：移动焦点行（自动滚动到可视区）
  - `→`：折叠分支先展开，已展开则进入第一个子行
  - `←`：展开分支先折叠，否则回到最近可见父行
  - `Home` / `End`：首行 / 末行；`PgUp` / `PgDn`：按视口行数翻页移动并滚动
  - `Enter` / `Space`：选择当前行（`aria-selected`，详情面板联动）
  - `Esc`：清除关键字筛选
  - 鼠标：点击行聚焦并选择，点击箭头展开 / 折叠，支持滚动条与滚轮
- **焦点迁移与播报**：过滤、折叠或“全部折叠”使当前焦点行移出视图时，焦点自动迁移到沿父链找到的
  最近可见祖先（若焦点本身是被整体过滤的根节点则回退到首个可见行）；迁移目标成为 roving tabStop 并
  滚动入视；`role="status"` / `aria-live="polite"` 状态条明确播报迁移原因、目标节点与命中统计，
  迁移时状态条呈警示色。在搜索框输入期间不抢夺 DOM 焦点。
- **无障碍**：`role="treegrid/row/gridcell/columnheader"`、`aria-level`、`aria-rowindex`、
  `aria-rowcount`（含虚拟总行数）、`aria-expanded`、`aria-selected`、可见焦点环、`prefers-reduced-motion`。

## 快速开始

```bash
npm install        # 已配置 .npmrc 使用 npmmirror 镜像；如环境配置了失效代理请先取消代理变量
npm run dev        # 开发服务器（默认 http://127.0.0.1:5173）
npm run build      # tsc --noEmit + vite build，产物在 dist/
npm run preview    # 预览生产构建（http://127.0.0.1:4173）
npm test           # Vitest 纯逻辑单元测试（17 项）
npm run smoke      # Playwright 端到端冒烟（需先 npm run build && npm run preview）
```

`npm run smoke` 使用本机 Playwright Chromium；脚本会自动在常见缓存目录查找
`chrome-headless-shell`。冒烟覆盖：虚拟渲染行数、滚动到底、全套键盘动作、Enter 选择与详情联动、
“龙井”过滤的祖先焦点迁移与播报文案、不相交路径回退首行、空结果、Esc 恢复、展开全部 10 万节点的
极限滚动、控制台错误检查（当前 37 项断言全部通过）。

## 目录结构

```
src/
  main.tsx                     # 入口
  App.tsx                      # 布局：头部统计 / 工具栏 / 播报状态条 / 网格 + 详情
  styles.css                   # 全部样式（含响应式与 reduced-motion）
  tree/
    types.ts                   # 领域模型与视图类型
    generateData.ts            # 种子随机的 100,920 节点数据集（确定性）
    logic.ts                   # 过滤 / 路径保留 / 扁平化 / 焦点迁移 / 键盘纯函数 / 高亮
    useArchiveExplorer.ts      # 状态编排、焦点对账 effect、键盘事件、播报
    logic.test.ts              # 单元测试
  components/
    TreeGrid.tsx               # 虚拟 TreeGrid（切片、绝对定位行、roving focus、ARIA）
    DetailPanel.tsx            # 选中节点详情 + 层级路径 + 键盘指南
scripts/
  browser-smoke.mjs             # Playwright 端到端冒烟
  take-screenshots.mjs          # 截图脚本
```

## 关键实现说明

- **过滤算法**：先在预计算 `searchText`（题名 + 档号 + 单位 + 日期 + 层级名 + 密级/期限）上做
  多词条 AND 子串匹配得到 `matchIds`；再沿 `parentId` 链向上闭包得到 `keepIds`（祖先路径）；
  最后按树顺序深度优先输出仅含保留节点的 `FlatRow[]`，保留分支默认展开。过滤态的手动折叠由
  `filterCollapsed` 承载，与浏览态 `expanded` 分离。
- **焦点对账**：`useArchiveExplorer` 的 effect 监听可见行变化；焦点不在 `visibleIds` 时调用
  `resolveFocusMigration`（父链最近可见祖先 → 首行 → 空视图 none），更新 `focusedId`、命令
  `scrollToIndex` 并写入播报；迁移后重渲染焦点行，TreeGrid 在网格持有焦点时把 DOM 焦点落到新行。
- **虚拟化**：滚动容器内为高度 `rows.length * 38` 的撑高层；行使用绝对定位 `top = index * 38`，
  渲染区间由 `scrollTop / clientHeight` 加 `OVERSCAN=8` 计算；焦点行若因滚轮离开切片会作为
  额外钉住行渲染，避免聚焦元素被卸载。
