# 数据差异网格（Svelte 5 + TypeScript）

从零实现的两版本数据差异网格：按**行**（记录）与**列**（字段）两个维度展示版本 A（旧快照）
与版本 B（新快照）之间的新增、删除、修改；支持「只显示冲突」、固定标识列、列拖拽/按钮重排，
以及上一处/下一处差异跳转。所有定位都基于稳定的行标识与列键，过滤切换与列重排都不会破坏
「跳转位置 ↔ 差异索引」的一致性。

## 运行

```bash
npm install
npm run dev       # 开发服务器（默认 http://localhost:5173，--host 0.0.0.0）
npm test          # Vitest：26 个纯逻辑 + 组件测试
npm run check     # svelte-check 类型/模板检查（0 error）
npm run build     # svelte-check + vite 生产构建
npm run preview   # 预览生产构建
```

## 功能与操作

- **行级增删改**：以标识列 `订单编号` 为主键匹配两个版本。
  - `新增`（绿色）：仅版本 B 存在，共 3 行（SO-2026-013/014/015）。
  - `删除`（红色）：仅版本 A 存在，共 2 行（SO-2026-011/012）。
  - `冲突`（琥珀色，即双方共有但字段不一致的「修改」行）：共 8 行
    （SO-2026-001/002/003/004/005/007/008/010），单元格内同时展示旧值（删除线）与新值（加粗）。
  - `一致`：2 行（SO-2026-006/009），默认隐藏，可勾选「显示相同行」作为上下文。
- **只显示冲突**：工具栏的 `只显示冲突` 开关与「冲突」筛选按钮状态同步，点击后网格与导航列表
  都只保留 8 条冲突记录，计数器变为 `第 x / 8 处差异`。
- **过滤与搜索**：`全部差异 / 新增 / 删除 / 冲突` 四种状态筛选（按钮带全局计数角标），
  外加关键字搜索（匹配订单号与任意单元格的旧值/新值）。
- **差异跳转**：`上一处差异` / `下一处差异` 按钮（循环导航）、点击任意差异行直接定位、
  快捷键 `Alt+←` / `Alt+→`。计数条 `第 n / N 处差异` 带 `aria-live` 播报；命中行高亮、
  自动滚动到可视区域，右侧「差异详情」面板逐列列出 A→B 新旧值。
- **固定标识列**：标识列默认 `position: sticky; left: 0` 固定在左侧（表头与单元格均固定，
  带阴影分隔），工具栏开关可取消固定；表头也有图钉标识。
- **列重排**：拖动任意表头（HTML5 拖拽，带落点前后指示线）或点击表头两侧的 `←/→` 按钮
  逐列移动；「重置列顺序」恢复规范顺序。列顺序与固定状态持久化到 `localStorage`
  （键 `data-diff-grid.view.v1`）。

## 关键正确性设计

导航索引的唯一真相来源是「当前过滤条件下由稳定身份组成的列表」：

- 每行差异的身份是 `diffId = row:${标识列值}`，每个单元格的身份是 `(rowId, columnKey)`；
  列重排只修改 `columnOrder: string[]` 展示数组，差异模型始终按列键索引。
- `selectNavItems(model, filter)` 依据状态筛选 + 关键字生成导航列表；计数器下标、
  行上的 `data-diff-index`、高亮行 `data-current` 全部由 `diffId` 在该列表中的位置派生。
- 切换过滤时 `reconcileCurrent`：若当前差异仍在新列表中则**保留同一身份**（索引自动重算，
  例如 SO-2026-004 在全部列表是第 4 处、在冲突列表也是第 4 处；SO-2026-003 在全部是第 3 处、
  在冲突列表也是第 3 处）；若不在新列表则落到新列表第一项。因此任何过滤切换后
  「计数 ↔ 高亮行 ↔ 详情」三者必然一致。
- 列重排前后 `currentDiffId` 与 `currentIndex` 不变；真实 Chromium 端到端冒烟验证了
  拖拽重排后继续跳转的身份正确性（14 项检查全部通过，无控制台错误）。

## 目录结构

- `src/lib/types.ts`：领域类型（数据集、列定义、行/单元格差异、导航项、过滤条件）。
- `src/lib/diff.ts`：纯函数差异引擎（值比较、行/列差异计算、过滤、导航索引与步进）。
- `src/lib/columns.ts`：列顺序纯函数（移动、拖拽落点重排、重置、指针落点判定）。
- `src/lib/data.ts`：内置两版本订单快照演示数据（15 个订单、9 列）。
- `src/lib/diff-store.svelte.ts`：Svelte 5 runes 状态源（过滤、查询、当前差异、列顺序、固定）。
- `src/lib/DiffGrid.svelte`：差异网格（粘性表头/标识列、双值单元格、表头拖拽与移动按钮）。
- `src/lib/DiffDetail.svelte`：当前差异的逐列 A/B 详情。
- `src/lib/Icon.svelte`：内联 SVG 图标。
- `src/App.svelte`：页面布局、工具条、导航条与全局快捷键。
- `src/lib/diff.test.ts`：引擎/列顺序/store 不变量单元测试（16 个）。
- `src/App.test.ts`：Testing Library 组件测试（10 个，覆盖两条核心验收不变量）。

## 自动化钩子

关键元素均带稳定 `data-testid` 与中文 aria 标签，便于外部测试驱动：
`filter-all/added/removed/conflict`、`conflict-only-toggle`、`search-input`、
`prev-diff`、`next-diff`、`diff-counter`（`diff-index-current` / `diff-index-total`）、
`pin-toggle-input`、`reset-columns`、`diff-table`、`column-header-<key>`、
`col-move-left-<key>` / `col-move-right-<key>`、`row-kind-<rowId>`、
`cell-<rowId>-<columnKey>`、`detail-row-id`、`grid-empty`。
差异行带 `data-row-id`、`data-diff-id`、`data-row-kind`、`data-current`、`data-diff-index`。
