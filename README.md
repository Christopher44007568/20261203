# Nebula 本地功能开关配置面板

一个**仅用于本地**的功能开关（Feature Flag）配置面板，基于 **Vue 3 + TypeScript + Vite** 构建。所有配置只保存在当前浏览器 `localStorage`，不依赖后端、不发起任何网络请求。

## 功能对照

- **作用域（Scope）**：`个人偏好 user` > `当前项目 project` > `全局默认 global` > 目录默认值，三层覆盖独立编辑、独立计数，刷新后按作用域正确恢复。
- **默认值（Default）**：每个开关在目录中声明 `defaultValue`；行内展示默认值，支持「清除本层覆盖（继承低层）」与「恢复默认（清除全部作用域覆盖）」，顶部支持一键全部重置（二次点击确认）。
- **依赖关系（Dependencies）**：开关可声明 `dependsOn` 父开关，构成有向无环图。父开关关闭时，依赖项自动锁定（开关禁用、入口标记不可用原因），但**绝不改写依赖项已有的选择**；父开关恢复后自动解除锁定并沿用原选择。支持传递依赖与根因说明。
- **回退开关（Fallback）**：开关可声明 `fallbackKey`。当它因依赖未满足而不可用时，界面入口改由回退开关的有效值决定，并在角标 / 详情中说明回退通道状态；用户主动关闭主开关时不触发回退。
- **入口不可用原因标注**：首页 7 个模拟功能入口实时受开关求值驱动；不可用 / 回退 / 已关闭均有角标与原因文案（含依赖根因链），点击可用入口可查看完整求值链路弹窗。
- **配置导入冲突逐项决策**：导出带版本标识的 JSON；导入时按 `作用域 + key` 对比，区分 `冲突`（两边取值不同）、`新增`、`未知开关`。每个冲突项可单独选择「保留本地 / 采用导入」，新增项可「导入 / 跳过」，并提供批量快捷操作；应用后合并、持久化并给出结果 Toast。
- **导出 / 持久化**：一键导出带时间戳的 JSON；状态写入 `localStorage` 键 `nebula-local-flag-panel:v1`，加载时做 schema 清洗（丢弃未知 key、非布尔值、非法作用域）。

## 快速开始

```bash
npm install        # 如官方源慢，可加 --registry=https://registry.npmmirror.com
npm run dev        # 启动开发服务器（默认 http://127.0.0.1:5173）
npm run build      # vue-tsc 类型检查 + 生产构建到 dist/
npm run preview    # 预览生产构建（http://127.0.0.1:4173）
npm test           # Vitest 单元 + 组件交互测试（30 个用例）
npm run typecheck  # 仅类型检查
```

## 目录结构

```
src/
  types.ts                 # 领域模型与导入计划类型
  data/scopes.ts           # 三个作用域定义与优先级
  data/catalog.ts          # 10 个开关目录（默认值/依赖/回退）+ 7 个界面入口
  core/
    engine.ts              # 纯函数求值：作用域合并、依赖图、锁定原因、回退
    storage.ts             # localStorage 读写与数据清洗（含内存存储）
    configIO.ts            # 导出序列化、导入解析、冲突计划、逐项合并
    store.ts               # Vue reactive 单例 store（动作 + 持久化 + Toast）
    *.test.ts              # 引擎 / IO / 存储 / store 测试
  components/
    Icon.vue               # 内联 SVG 图标集（无 emoji 字体依赖）
    ScopeBar.vue           # 作用域切换
    FlagRow.vue            # 开关行（切换、依赖芯片、锁定原因、保留提示）
    EntryCard.vue          # 界面入口卡片与不可用原因角标
    ImportDialog.vue       # 导入冲突逐项决策弹窗
    EntryModal.vue         # 入口求值链路详情
    ToastStack.vue         # 全局提示
  App.vue                  # 页面组装
  styles.css               # 设计令牌与全部样式
```

## 核心语义

- `rawValue`：跨作用域优先级合并后的用户选择，**依赖锁定不会修改它**——这是「恢复后保留原选择」的保证。
- `available`：所有直接依赖均 `available && rawValue === true`（递归求值，传递锁定会生成根因信息）。
- `effectiveValue`：`available` 时取 `rawValue`；被锁定且配置了回退开关时取回退开关的 `effectiveValue`；否则为 `false`。
- 面板开关在锁定时为 `disabled`，但 `aria-checked` / `data-raw-value` 仍暴露保留的选择，便于无障碍与自动化验证。

## 验证情况

- `vue-tsc --noEmit` 通过；`vite build` 通过（gzip 后 JS ≈ 42 KB、CSS ≈ 5 KB）。
- Vitest 30 个用例全部通过，覆盖作用域优先级、依赖锁定与选择保留、传递根因、回退分支、导入冲突逐项合并、刷新持久化，以及挂载真实 `App` 的 UI 交互。
- 使用 Playwright + 无头 Chromium 对生产构建执行 25 项端到端断言（含刷新、导入冲突、回退链路），全部通过且无控制台错误。

> 调试钩子：浏览器控制台可访问 `window.__FLAG_PANEL__.store`（store 单例）与 `catalog` / `entries` 目录。

Repository initialized for 20261203.
