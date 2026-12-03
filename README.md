# 工单工作台 · URL 状态双向同步（React + TypeScript）

一个 72 条确定性工单数据的工作台页面：**筛选、排序、行展开状态全部与 URL 查询参数双向同步**。
支持版本化状态结构与旧版（v1）参数自动迁移；非法参数被安全忽略，并在页面顶部**逐条给出可恢复提示**。
刷新、复制链接到新上下文都能还原完全一致的视图；浏览器前进 / 后退只读取 URL，不产生额外历史条目。

## 功能范围

- **筛选**：关键字（标题 / 描述 / 编号 / 负责人 / 处理动态）、状态多选、优先级多选、业务分类多选，
  侧边栏带分面计数，已选条件以可单独移除的 Chips 展示。
- **排序**：创建时间、更新时间、优先级、工单编号、标题五列可点击排序，表头暴露 `aria-sort` 与方向箭头。
- **展开状态**：每行可展开详情（问题描述 + 处理时间线），支持“展开全部 / 收起全部”，展开 ID 集合编码进 URL。
- **URL 双向同步**：UI 操作 → URL；首次加载 / `popstate` → UI，单一状态源是 `PageState`。
- **版本迁移**：当前协议 `v=2`，内置 `v1 → v2` 迁移管道（键名、枚举码、排序值、数字 ID 前缀），
  迁移报告逐字段记录映射，无法映射的项逐条提示。
- **非法参数处理**：非法枚举 / 排序值 / 展开 ID / 未知参数逐项拒绝并提示原值与合法取值，
  加载时用 `replaceState` 把地址栏清洗为规范链接；提示区提供“复制清理后的链接”与逐条 / 全部关闭。
- **历史语义**：离散操作 `pushState` 一条；关键字连续输入与链接规范化用 `replaceState`；
  `popstate` 回读 URL 但绝不回写历史，杜绝同步环与多余条目。
- **可访问性与响应式**：语义化表格、`aria-expanded / aria-sort / aria-live`、键盘可达、
  `prefers-reduced-motion`、窄屏单列布局。

## 技术栈与命令

- React 18 + TypeScript 5（`strict`）+ Vite 5；测试 Vitest 2（node 环境，纯逻辑）；
  端到端 Playwright（真实 Chromium headless shell）。

```bash
npm install        # 或使用环境内已安装的依赖树
npm run dev        # 开发服务器 http://127.0.0.1:5173
npm run typecheck  # tsc --noEmit
npm test           # Vitest：21 个单元测试（协议解析 / 迁移 / 历史控制器）
npm run build      # 类型检查 + 生产构建到 dist/
npm run preview    # 预览构建产物 http://127.0.0.1:4173
npm run smoke      # 对已启动的 preview（默认 4173）运行 75 项浏览器检查
npm run e2e        # 一键：构建后自动起 preview(4188) 并运行冒烟
```

## 目录结构

```
src/
  url-state/
    types.ts         # PageState(v2)、Notice、MigrationReport、HistoryPort
    schema.ts        # 枚举 / 中文标签 / 校验与规范化工具
    migrate.ts       # v1 旧协议解析与逐值映射、逐条拒绝诊断
    codec.ts         # parseUrl / serializeState / buildShareUrl（协议主管道）
    historySync.ts   # UrlStateController + 浏览器 History 适配器
    codec.test.ts    # 解析、迁移、非法参数、往返序列化测试
    historySync.test.ts # push/replace/popstate 历史语义测试（内存 Mock）
  data/
    tickets.ts       # 种子随机生成的 72 条确定性工单
    selectors.ts     # 筛选 / 排序 / 分面计数
  hooks/
    useUrlSyncedPage.ts # useSyncExternalStore 接入控制器与全部动作
  components/
    NoticeBanner.tsx # 逐条可恢复提示 + 迁移明细
    FilterSidebar.tsx
    TicketTable.tsx  # 可排序表头 + 可展开详情行 + 空态
    HelpDialog.tsx   # 协议与迁移说明弹窗
  App.tsx / main.tsx / styles.css
scripts/browser-smoke.mjs # 75 项端到端检查（含历史长度不变量、刷新/分享一致性）
e2e/verify.mjs            # 一键 e2e  runner
```

## URL 协议（当前 v2）

规范查询串固定带 `v=2`，默认值省略，列表为逗号分隔，文本经 `URLSearchParams` 编码：

| 参数 | 对应状态 | 合法取值 | 缺省 |
| --- | --- | --- | --- |
| `v` | 协议版本 | `2` | 始终写入 |
| `q` | `query` 关键字 | 自由文本（trim + 空白折叠，≤80 字） | 空 |
| `status` | `statuses` | `open` / `in_progress` / `resolved` / `closed` | 空=全部 |
| `pri` | `priorities` | `low` / `normal` / `high` / `urgent` | 空=全部 |
| `cat` | `categories` | `billing` / `account` / `product` / `logistics` / `technical` | 空=全部 |
| `sort` | `sortKey` | `created_at` / `updated_at` / `priority` / `id` / `title` | `created_at` |
| `dir` | `sortDir` | `asc` / `desc` | `desc` |
| `open` | `expandedIds` | `T-1001` 形式且存在于数据集的工单 ID | 空 |

示例：

```text
/?v=2&q=%E5%8F%91%E7%A5%A8&status=open%2Cresolved&pri=normal&cat=billing%2Caccount&sort=title&dir=asc&open=T-1001%2CT-1002
```

## 旧版 v1 参数迁移

检测规则：`v=1` / `ver=1`，或出现旧键 `kw / st / pr / orderBy / order / expanded`（无版本标记时也按 v1 处理）。
迁移在 `src/url-state/migrate.ts` 中以纯函数实现，产出规范草稿 + 迁移报告 + 逐条提示：

| v1 旧参数 | v2 新参数 | 映射规则 |
| --- | --- | --- |
| `ver=1` / `v=1` | `v=2` | 版本升级 |
| `kw` | `q` | 关键字原样保留 |
| `st=new / processing / done / closed` | `status=open / in_progress / resolved / closed` | 状态码重命名；未知码（如 `doing`、`bogus`）逐项拒绝 |
| `pr=low / med(medium) / high / urgent` | `pri=low / normal / high / urgent` | `med → normal` |
| `cat=pay(payment) / acc(account) / prod(product) / logi(logistics) / tech(technical)` | `cat=billing / account / product / logistics / technical` | 分类码改为完整语义码 |
| `orderBy=time(created) / updated(update) / prio(priority) / title / id` | `sort=created_at / updated_at / priority / title / id` | 字段重命名；未知值回退默认并提示 |
| `order=asc(ascending) / desc(descending)` | `dir=asc / desc` | 方向值规范化 |
| `expanded=1001`（4 位数字） | `open=T-1001` | 加 `T-` 前缀；格式错误或数据集中不存在的 ID 单独提示 |

迁移完成后，控制器用 `replaceState` 把地址栏替换为规范 v2 链接（**不新增历史条目**），
页面顶部显示一条迁移摘要 + 每个字段的映射明细；所有无法迁移的片段以红色条目单独列出，
文案中包含原始键名、原始值与原因，例如：

```text
旧版参数 st=bogus 中的值 “bogus” 无法映射到新版状态，已单独忽略。
迁移后的展开工单 T-9999 在当前数据中不存在，已单独忽略。
```

## 非法参数与可恢复提示

`parseUrl(search, { knownTicketIds })` 是唯一的 URL 入口，返回 `{ state, notices, migration, canonicalSearch, needsNormalization }`：

- 合法值进入 `PageState`（数组去重并按规范顺序排序，展开 ID 按字典序）；
- 每个被拒绝的片段生成一条稳定 ID 的 `UrlNotice`（`invalid-item / unknown-param / unsupported-version / migration`），
  提示始终携带 `rawKey` 与 `rawValue`，并标记 `recoverable`；
- UI 的 `NoticeBanner` 逐条渲染，提供「复制清理后的链接」（剪贴板 API + `execCommand` 降级）、
  单条关闭、「全部忽略」；复制结果有 `role="status"` Toast 反馈；
- 解析层不依赖 React / DOM，单元测试用内存 `HistoryPort` 覆盖全部边界。

## 历史与双向同步语义

`UrlStateController`（`src/url-state/historySync.ts`）是 URL 与状态的唯一协调者：

1. **初始化**：解析 `location.search` → 迁移 / 校验；若与规范串不一致，仅调用一次 `replaceState` 清洗。
2. **用户操作**：React 动作调用 `commit(next, mode)`：
   - 筛选勾选、排序、行展开 / 折叠、展开全部、重置等离散操作 → `pushState`，一次操作恰好一条历史；
   - 关键字逐字输入 → `replaceState`，连续输入合并在当前条目，不产生逐键历史。
3. **前进 / 后退**：`popstate` 回调只执行 `parseUrl(port.getSearch())` 并发布快照，
   **不调用任何 history 写入**，因此不会产生额外条目或状态↔URL 同步环。
4. React 侧通过 `useSyncExternalStore(controller.subscribe, controller.getSnapshot)` 订阅，
   快照对象仅在发布时替换；控制器在组件生命周期内单例，StrictMode 下初始化幂等。

端到端冒烟对该不变量有直接断言：4 次离散操作后 `history.length === 初始 + 4`，
连续 4 次后退 + 4 次前进过程中长度保持不变，且每一步 UI 与 URL 参数一致；
刷新与全新浏览器上下文打开最终链接时，`{ query, checked, sort, expanded }` 完全相等。

## 验收点对照

- 筛选 / 排序 / 展开与 URL 双向同步：`src/url-state/codec.ts` + `src/hooks/useUrlSyncedPage.ts` + `scripts/browser-smoke.mjs`。
- 刷新 / 分享状态一致：冒烟「刷新后」「分享链接（全新上下文）」`assertSameUiState`。
- 前进后退无额外历史：冒烟记录 `history.length` 并在遍历前后断言；`historySync.test.ts` 验证 popstate 零写入。
- 版本迁移：`codec.test.ts` 的 v1 用例（含无版本标记的旧键识别）与冒烟「旧版链接」场景。
- 非法参数安全忽略 + 可恢复提示：21 个单测中的非法参数组 + 冒烟 75 项检查中的逐条提示 / 剪贴板 / 关闭。
- React + TypeScript：`npm run typecheck` 与 `npm run build`（`tsc --noEmit && vite build`）均通过。

## 扩展新版本

新增协议版本时：在 `types.ts` 提升 `CURRENT_STATE_VERSION`，在 `migrate.ts` 增加 `vN → v(N+1)`
映射函数并在 `codec.ts` 的协议分发中接入；旧版本链接会沿迁移链收敛到当前 `PageState`，
迁移报告与逐条提示自动复用现有 `Notice` 管道。

## 验证产物

运行 `npm run e2e` 后，`artifacts/` 下会生成 `01-legacy-migration.png`、`01b-legacy-expanded.png`、
`02-invalid-params.png`、`03-synced-state.png`、`04-shared-link.png`、`05-back-forward-restored.png`、
`06-expanded-all.png` 与 `smoke-run.log`（75 项 PASS 记录）。
