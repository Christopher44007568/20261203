# 十万条检查项虚拟化清单（React + TypeScript）

一个面向 100,000 条检查项的高性能虚拟化清单：按 10 个检查分组组织数据，支持分组折叠、
多选、状态筛选与键盘逐项勾选。选择状态以稳定 ID 为键保存在外部仓库中，行被虚拟滚动回收、
筛选切换或分组折叠都不会丢失；批量勾选严格限定在“当前列表中符合规则且可见”的项，
清空筛选后选择计数始终一致。

## 功能

- **十万条数据**：确定性种子生成 10 个分组 × 10,000 条，共 100,000 条（待检查 31,976 /
  已通过 50,007 / 异常 18,017），每次加载数据完全一致。
- **虚拟滚动**：固定行高 + 二分查找窗口区间 + overscan，任意滚动位置 DOM 中只挂载约 20–40 行；
  十万行总高度约 5,600,460px，滚动与键盘跳转均为 O(log n) 定位。
- **分组折叠**：分组头点击或 `←`/`→` 折叠展开；分组复选框支持全选 / 半选（mixed）/ 取消三态。
- **多选**：点击行或复选框勾选；选择仓库 `Set<id>` + 版本号，`useSyncExternalStore` 订阅，
  行组件只按 `item.id` 读取选中态，回收重挂载后自动恢复。
- **状态筛选**：全部 / 待检查 / 已通过 / 异常分段筛选，按钮上带各状态实时计数；空分组自动隐藏。
- **键盘逐项勾选**：roving tabindex，`↑`/`↓` 在检查项间移动并自动滚动入视、跟随焦点，
  `Space`/`Enter` 勾选，`Home`/`End` 跳到首尾；分组头控件上按 `↑`/`↓` 也可进入本组首项。
- **批量语义与计数一致性**：
  - “勾选当前列表 N 项”的目标 = 当前模型中的检查项行（通过状态筛选 **且** 所属分组展开）。
  - 批量只对这些 ID 做一次 `addMany`，不触碰被筛选规则排除的项。
  - 计数始终由 `SelectionStore.size` 派生；筛选前后、折叠展开前后、批量前后计数口径一致。
  - 工具栏同时显示 `已选 N / 100,000` 与 `当前列表 已选 x / y`。

## 技术栈

React 19 + TypeScript（strict）+ Vite 8 + Vitest 5；虚拟列表为自研固定行高窗口
（`src/lib/visibleModel.ts`），无额外运行时依赖。

## 快速开始

```bash
npm install        # 当前环境已附带可离线使用的 node_modules
npm run dev        # 开发服务器，默认 http://127.0.0.1:5199
npm test           # Vitest 单元测试（21 项，覆盖数据/选择仓库/可见模型/计数一致性）
npm run build      # tsc --noEmit + vite build，产物在 dist/
npm run preview    # 预览生产构建
```

## 目录结构

```
src/
  data/checkItems.ts        # 确定性十万条数据与分组定义
  lib/selectionStore.ts    # 按 ID 索引的选择仓库 + useSelectionVersion
  lib/visibleModel.ts       # 筛选/折叠扁平化模型、虚拟窗口二分、滚动定位纯函数
  components/
    App.tsx                 # 状态组合与批量/清空动作
    Toolbar.tsx             # 状态筛选、计数、批量勾选、清空
    VirtualCheckList.tsx    # 虚拟视口、滚动节流、键盘光标与焦点管理
    GroupHeader.tsx         # 分组头（折叠按钮 + 三态分组复选框）
    CheckRow.tsx            # 检查项行（role=checkbox、roving tabindex、按键处理）
    StatusBadge.tsx        # 状态徽标
    CheckboxMark.tsx       # 勾选/半选标记
  *.test.ts(x)              # Vitest 测试
  styles.css                # 全部样式（含响应式与键盘焦点样式）
verify/browser-check.mjs    # Playwright/CDP 浏览器验收脚本（26 项断言）
```

## 浏览器验收脚本

`verify/browser-check.mjs` 用本机 Playwright + Chromium 对运行中的应用做端到端断言，
覆盖：虚拟挂载行数、120 次连续方向键不丢步且焦点唯一、Space 勾选、滚动到底/回顶后选择保持、
筛选异常→批量→清空筛选计数一致且无越界选中、三种状态分批后总计 100,000、折叠批量 90,000 →
展开补齐 100,000、分组三态、控制台零错误。

```bash
# 先启动 npm run dev（或 preview），然后：
node verify/browser-check.mjs
# 可选环境变量：BASE_URL、PW_CORE_PATH、CHROME_PATH
```
