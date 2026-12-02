# 数据目录树多选器（Svelte + TypeScript）

面向十万级节点数据目录的树形多选应用：父子级联、部分选择（半选）、跨筛选保持选择、
按操作批次整批撤销/重做，并让「同一祖先下反复全选/取消后的最终集合」始终可解释、可审计。

## 功能一览

- **十万节点目录**：确定性生成恰好 `100,000` 个节点（10 数据域 → 8 业务分类 → 12 数据表 → 字段），
  DFS 预序编号、子树区间连续，生成过程可复现（固定种子）。
- **父子级联**：勾选父节点即对整棵子树提交一个批次；取消同理。点击半选父节点会把整棵子树补全。
- **三态复选框**：每个节点的状态由「子树内已选数量 / 子树节点总数」实时推导：
  相等为全选、为 0 为未选、否则为半选（横线）。
- **跨筛选保持选择**：搜索/筛选只改变可见行（匹配节点 + 祖先路径），选择引擎与筛选完全解耦；
  「全选筛选结果」把当前匹配节点作为一个独立批次叠加，清除筛选后选择原样保留。
- **批量撤销 / 重做**：每个用户手势（全选子树、取消子树、筛选全选、批量移除、清空）都是一个
  记录精确 id 增量（`added` / `removed`）的批次；顶部按钮与 `Ctrl+Z` / `Ctrl+Shift+Z` 可整批回退/前进，
  历史面板支持「撤销此步及之后」与节点定位高亮。
- **可解释性**：当前显式选择集恒等于「已应用批次栈」的确定性回放（引擎内置一致性校验）；
  每行的 `?` 打开溯源面板，给出该节点的状态计数、最近来源批次、相关操作批次；
  「选择说明」页常驻模型规则与批次栈。
- **实时计数**：顶部大字号实时显示 `已选 N / 100,000` 与覆盖率进度条（`aria-live`）。
- **高性能渲染**：树与已选清单均为定高虚拟滚动（仅渲染视口窗口 + overscan），
  展开全部 10 万行、滚动到底部、根节点整树勾选均流畅；选择计数更新沿祖先链 O(深度)。
- **已选面板**：DFS 顺序的虚拟清单、路径展示、单项移除（移除整棵子树）、勾选多项合并子树批量移除、
  复制 TSV 清单、清空（均可撤销）。
- **可访问性**：`role="tree/treeitem/checkbox"`、`aria-checked="true|false|mixed"`、键盘可达、焦点样式。

## 快速开始

```bash
npm install        # 已配置 npmmirror 镜像（.npmrc）
npm run dev        # 开发服务器，默认 http://127.0.0.1:5173
npm run build      # 类型无关的生产构建（vite build），产物在 dist/
npm run preview    # 预览生产构建，http://127.0.0.1:4173
npm run check      # svelte-check + tsc 严格类型检查
npm test           # vitest 运行选择引擎单元/属性测试（12 个用例）
```

> 本沙箱若残留指向 `127.0.0.1:7897` 的失效代理环境变量，安装依赖时可临时绕过：
> `env -u https_proxy -u HTTPS_PROXY -u http_proxy -u HTTP_PROXY -u all_proxy -u ALL_PROXY npm install`
> （`node_modules` 已随仓库工作区安装完成，`npm test / check / build / dev` 均无需联网。）

## 架构与核心模型

```
src/
├── main.ts                      # Svelte 入口
├── App.svelte                   # 布局、标签页、快捷键、跨面板定位、Toast
├── app.css                      # 设计系统与全部样式
├── lib/
│   ├── state.ts                 # 单例 catalog/tree/engine + UI stores + 派生筛选
│   ├── toast.ts                 # 轻量提示
│   ├── catalog/
│   │   ├── types.ts             # CatalogNode / NodeType
│   │   ├── generateCatalog.ts   # 确定性生成恰好 100,000 节点
│   │   └── treeIndex.ts         # DFS 预序索引、子树区间/尺寸、flattenTree 筛选
│   ├── selection/
│   │   ├── SelectionEngine.ts   # 与框架无关的选择引擎（批次/撤销/溯源）
│   │   └── SelectionEngine.test.ts
│   └── components/
│       ├── Toolbar.svelte       # 防抖搜索、展开/折叠、全选筛选结果
│       ├── VirtualTree.svelte   # 树虚拟滚动 + scrollToId 定位高亮
│       ├── TreeRow.svelte       # 行： Chevron / 三态复选 / 徽标 / 高亮 / 解释
│       ├── TriCheckbox.svelte   # role=checkbox 三态控件
│       ├── Highlight.svelte     # 关键词命中高亮
│       ├── SelectionBar.svelte  # 实时计数、进度、撤销/重做/清空
│       ├── SelectedPanel.svelte# 已选虚拟清单 + 批量移除 + 复制 TSV
│       ├── HistoryPanel.svelte  # 批次时间线、整批撤销、定位
│       └── ExplainPanel.svelte  # 节点溯源 + 模型规则 + 批次栈一致性
```

### 选择状态如何表示

引擎维护三样东西：

1. `selected: Set<NodeId>` —— 当前**有效显式选择集**，每个被选中的节点 id 都在其中（级联会把整棵
   子树的 id 写入）。
2. `counts: Int32Array(n)` —— `counts[i]` 为预序下标 `i` 的子树内已选节点数；任何 id 增删都沿
   祖先链 `O(深度)` 更新。三态完全由 `counts[i]` 与 `tree.size[i]` 比较得到，不依赖遍历子树。
3. `undoStack / redoStack: Batch[]` —— 批次栈。每个 `Batch` 记录手势标签、目标节点、
   `added: string[]` 与 `removed: string[]` 两组**精确 id 增量**。

提交一个手势时，先对当前集合做差得到真实增量，再应用到 `selected` 与 `counts` 并压栈；
撤销 = 对批次做逆补丁（移除 `added`、恢复 `removed`），重做 = 重放正补丁。新操作会清空 redo 分支。

### 为什么反复全选/取消后的集合「可解释」

- 当前集合不是一堆互相覆盖的 UI 状态，而是**已应用批次栈从空集确定性回放**的结果
  （`engine.replayApplied()`，并有 `isConsistentWithHistory()` 断言两者相等）。
- 同一祖先下的 全选 → 取消 → 全选 … 每一步都留下带 `+N / −N` 计数的批次记录；
  例如交易域（10,041 节点）下取消「订单管理」（−1,255）后再全选，最终集合等价于最后一个生效批次，
  历史面板与 `?` 溯源会列出全部相关批次。
- 撤销/重做按线性历史精确回退；`undoThrough(batchId)` 支持「撤销此步及之后」。

### 筛选与选择解耦

`flattenTree(tree, expanded, query)` 只产出渲染行：无查询时按展开集合遍历；有查询时保留所有命中节点
及其祖先链。筛选不调用任何选择变更 API；「全选筛选结果」通过 `engine.selectIds(matchedIds, label)`
把命中 id 作为**一个批次**加入，因此切换/清除筛选、甚至换关键词后，选择集与计数都保持不变。

## 测试与验证

`npm test`（Vitest，Node 环境）覆盖 `src/lib/selection/SelectionEngine.test.ts` 共 12 个用例：

- 目录生成恰好 100,000 节点、id 唯一、父子连通、DFS 子树区间连续、搜索词命中量合理。
- 小树上的级联/三态：全选子树、取消单个分类后父节点半选、点击半选父节点补全。
- 同一祖先下 6 轮全选/取消循环后收敛到同一最终集，且与历史回放一致。
- 10 万节点真实目录上的计数精确性（域 ≈ 1 万、取消表后域变半选）。
- 撤销/重做的精确 id 增量、新操作清空 redo 分支、清空为单批次、`undoThrough` 语义。
- 跨筛选保持：`订单` 筛选 → 全选匹配 → 清筛选/换关键词，选择集不变。
- 1,500 步随机混合手势与独立参考模型逐节点比对集合与三态；800 步随机 undo/redo 历史一致性。

另外已用 Playwright + Chromium 对生产构建执行 36 项端到端断言（真实浏览器），包括：
首屏 90 行展平、域勾选计数 10,041、取消分类后 8,786 且域为 `mixed`、4 轮循环收敛、
`订单` 5,008 匹配跨 4 个数据域、筛选全选/清除保持、批量撤销/重做、历史定位高亮、
已选虚拟清单徽标一致、全部展开后页脚 `可见 100,000 行` 而 DOM 仅挂载约 30 行窗口、
滚动到底部仍为窗口渲染、`Ctrl+Z / Ctrl+Shift+Z` 生效，且全程无 console/page 错误。

## 性能要点

- 10 万节点对象与 `Int32Array` 索引（父指针、子树尺寸、选择计数）内存占用可控。
- 虚拟滚动行高固定 `34px`（已选清单 `38px`），只渲染视口 + 12/10 行 overscan。
- 批次增量以 id 数组精确记录；计数更新只走祖先链（目录深度 ≤ 4）。
- 搜索为预计算 `searchText` 的单次 `includes` 扫描 + 140ms 防抖；筛选结果行同样虚拟滚动。

## 技术栈

Svelte 4（经典响应式 + store 契约）、TypeScript 5（strict）、Vite 5、Vitest 3、svelte-check 3。
无运行时第三方依赖（仅 Svelte 自身），构建产物约 24 KB gzip JS + 3.9 KB gzip CSS。
