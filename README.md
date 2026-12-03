# Runtime Config Console（运行时前端配置加载与校验控制台）

基于 **React 19 + TypeScript + Vite** 的运行时配置治理演示系统：在浏览器运行时拉取 JSON 配置，
完成 schema 校验、版本迁移、安全默认值合并，并提供可视化校验界面与一键修复；
配置修正后**仅重载受影响的配置模块**，单个配置错误或模块异常都不会导致空白页。

## 快速开始

```bash
npm install
npm run dev        # 开发服务器（http://127.0.0.1:5180）
npm test           # Vitest 单元测试（28 个用例）
npm run typecheck  # tsc --noEmit 严格类型检查
npm run build      # 类型检查 + 生产构建（输出 dist/）
npm run preview    # 预览构建产物（http://127.0.0.1:4180）
```

> 依赖已随仓库环境安装到 `node_modules/`，`package-lock.json` 已生成；离线环境可直接 `npm run build`。

## 需求映射

| 需求 | 实现 |
| --- | --- |
| 运行时加载配置 | `src/config/loader.ts`：`fetch` 拉取 `public/runtime-config.json`，超时/HTTP/网络错误兜底；支持 `?config=<id>`、`?configUrl=<url>` 与 localStorage 覆盖 |
| 缺失项 | `validator.ts` 逐字段检查 `required`，产出 `missing-required` 错误与路径、期望值、修复值 |
| 类型错误 | 区分 `type-mismatch` / `enum-invalid` / `range-invalid` / `format-invalid`，展示期望类型与实际值，支持安全强制转换（如 `"8000"` → `8000`） |
| 未知字段 | 递归扫描 schema 之外的键，输出 `unknown-field` 警告与值预览；原始配置完整保留，默认不阻断启动，可逐条/批量移除 |
| 过期版本 | `migrations.ts` 实现 v1→v2→v3 迁移链（旧字段重命名、布尔模式转换、语言映射、widget id 更新、新字段补默认）；v2 警告并可一键迁移，v1 全链迁移，v99/过旧版本拒绝迁移并回退默认 |
| 安全默认值 | `schema.ts` 的 `SAFE_DEFAULT_CONFIG`；校验后按字段合并，非法字段回退默认/收敛区间，每个配置段独立标记 `ok / warning / defaulted` |
| 修复提示 | 每条问题含中文说明、期望/实际、修复建议与机器可执行 `FixKind`；配置中心支持单项修复、一键全部安全修复、移除未知字段、重置默认、编辑器手动修改（Ctrl/⌘+Enter） |
| 单错误不白屏 | 配置管线永不抛错；每个模块卡片包 `ModuleErrorBoundary` 隔离渲染异常，应用根部有 `RootErrorBoundary` 全页兜底；可通过卡片虫子按钮注入模块异常验证 |
| 未知字段不影响启动 | 未知字段只进入诊断报告与保留区，不参与 `resolved` 配置与模块渲染；增删未知字段不产生任何模块世代递增 |
| 修正后只重载受影响模块 | 配置按 6 个 section 分片（app/theme/features/api/locale/dashboard），store 提交时按 **schema 已知路径 + 解析切片** 差异计算受影响分片，仅递增对应 `revision`；`ModuleCard` 以 `key={revision}` 重挂载该模块并写入重载日志 |

## 目录结构

```
public/
  runtime-config.json          # 健康的 v3 运行时配置（应用默认加载）
  configs/fault-*.json         # 故障预设：missing/types/unknown/stale/ancient/unsupported/corrupt
src/
  config/
    types.ts                   # 领域类型、Issue/Report/State/Trigger
    schema.ts                  # 安全默认值、字段 schema 表、路径工具
    migrations.ts              # v1→v2→v3 迁移链与版本探测
    validator.ts                # JSON 解析、管线编排、字段校验、未知字段扫描、安全合并
    fixes.ts                   # 单项/批量修复、未知字段移除、规范化 JSON
    loader.ts                  # 运行时 fetch、查询参数与 localStorage 源解析
    store.ts                   # 框架无关 store（useSyncExternalStore）+ 定向重载计算
    useConfig.ts               # React 绑定：整状态 / 单分片 / 世代号
    *.test.ts                  # 28 个 Vitest 用例（校验器 + store 重载语义 + loader）
  components/
    TopBar.tsx                 # 顶栏：健康状态、重新拉取、故障注入菜单、配置中心入口
    ConfigCenter.tsx           # 右侧抽屉：概览统计、来源、批量操作、问题列表、编辑器
    IssueList.tsx / RawConfigEditor.tsx
    ModuleCard.tsx             # 卡片壳：健康标记、世代徽章、故障注入、边界与 keyed 重挂载
    ErrorBoundary.tsx         # 模块级 + 根级错误边界
    ReloadLog.tsx              # 定向重载日志（时间/触发方式/模块标签/说明）
    DiagnosticsPanel.tsx       # 未知字段保留区
    PipelineCard.tsx          # 加载与防护管线说明
    modules/                   # 六个配置驱动模块：AppIdentity/Theme/Features/Api/Locale/Dashboard
  hooks/useMountAge.ts        # 模块实例挂载时长（重挂载后归零，直观证明定向重载）
  styles.css                   # 设计系统与全部样式
```

## 演示路径（建议）

1. 打开应用：六个模块卡片按 `runtime-config.json` 渲染，顶栏显示「配置健康」，侧栏日志记录初始挂载。
2. 点击顶栏「故障注入 → 类型错误」：配置中心自动打开，列出 `api.timeoutMs / retries / mock` 三个类型错误，
   显示期望类型、实际值与转换建议；背后 API 卡片切换到安全默认值并标记「安全默认」。
3. 点击「一键应用全部安全修复」：仅 `ApiModule` 世代号递增（如 `gen #1 → #3`，预设载入与修复各一次），
   其余五个模块保持 `gen #1` 且本地状态不重置；重载日志中该次修复只出现 `ApiModule`。
4. 选择「未知字段」：统计显示 4 个保留字段，状态为 0 错误 4 警告；点击「移除全部未知字段」后
   所有世代号不变，日志记录「无模块重载」。
5. 选择「过期版本 v2 / 远古版本 v1」：查看迁移信息与过期告警；点击「应用迁移并升级到 v3」后校验通过，
   只有迁移实际触及的分片重载（v2 预设下 app 段不变）。
6. 选择「损坏的 JSON」：编辑器内显示行列级解析错误，六个卡片仍在，全部模块回退安全默认值。
7. 点击任意卡片右上角虫子图标注入模块渲染异常：仅该卡片进入错误边界兜底，其余模块与侧栏正常；
   点击「重试该模块」恢复。

也可以直接用查询参数进入某个故障场景，例如 `http://127.0.0.1:5180/?config=types`。

## 设计要点

- **配置即数据，UI 不信任配置**：所有模块只消费 `resolved`（经过迁移、校验、默认合并的 `AppConfig`），
  原始 `raw` 与诊断报告分离，保证任何输入都有合法渲染结果。
- **分片级响应式**：store 以 `SectionId` 为粒度维护 `revisions`，模块通过 `useConfigSection` 订阅切片；
  提交时基于 schema 已知路径差异 + 解析结果差异计算受影响集合，未知字段变化不计入。
- **可测试的核心**：配置引擎与 store 不依赖 React/DOM，28 个单元测试覆盖全部问题类别、迁移、修复与重载语义；
  另有 Playwright 端到端冒烟覆盖完整交互链路（27 项断言，0 未捕获页面错误）。

## 技术栈

React 19 · TypeScript 5.7（strict）· Vite 6 · Vitest 3 · 原生 CSS（无 UI 框架依赖）· Playwright（仅验证用）
