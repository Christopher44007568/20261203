# 嵌套标签选择器（Vue 3 + TypeScript）

一个可直接运行的嵌套标签多选页面，支持任意层级标签树、父子级联继承、父级半选（indeterminate）、禁止选择、例外覆盖，以及与选择状态完全隔离的折叠/展开状态。

## 功能亮点

- **多层级标签树**：递归 `TagTreeNode` 组件渲染任意深度，含展开箭头、标签描述和子树计数。
- **多选与父子继承**：勾选父级会级联选择所有可选子树；取消某个子项后，父级立即派生为半选横线状态。
- **部分选择可识别**：`checked / partial / empty` 三种状态均由子树实时计算，原生复选框同步设置 `indeterminate` 和 `aria-checked="mixed"`。
- **禁止选择**：节点可标记为 `forbidden`，复选框禁用；级联和计数会跳过该硬约束节点。
- **例外覆盖**：节点可标记为 `exception`，其分支不会被祖先批量操作覆盖；直接点击该节点仍可发起新的显式选择。
- **折叠不影响状态**：`expanded` 是独立集合，只控制渲染；折叠、展开、全部折叠/展开都不会改写 `checked`。
- **可检查状态**：右侧面板展示完全选中标签、半选父级、禁止/例外清单和实时状态 JSON。
- **验收剧本**：页面内“一键复现场景”自动执行“全选前端技术 → 取消 Vue 3 → 标记例外 → 折叠再展开”。

## 快速开始

```bash
npm install
npm run dev
```

默认启动地址为 `http://127.0.0.1:5173`；端口被占用时 Vite 会自动寻找可用端口。

其他命令：

```bash
npm run typecheck   # vue-tsc 严格类型检查
npm test            # Vitest 核心状态模型测试
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览 dist 生产产物
```

当前工作区已安装依赖；若本机 npm 代理 `127.0.0.1:7897` 不可用但可直连 npm 源，可使用：

```bash
env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy \
  -u ALL_PROXY -u all_proxy npm install
```

## 状态模型

核心逻辑位于 `src/lib/tagTree.ts`，与 Vue 解耦，可单独测试：

```ts
interface TagSelectorState {
  checked: Set<string>;                       // 已应用的选择集合
  policies: Map<string, 'forbidden' | 'exception'>;
  expanded: Set<string>;                       // 仅控制折叠/展开
}
```

- `getNodeStatus(id, state, index)` 遍历节点子树，统计未被禁止的节点：
  - 全部选中：`checked`
  - 部分选中：`partial`
  - 无选中或无可选节点：`empty`
- `toggleNode(id)` 根据当前派生状态决定本次目标值：非完全选中时执行全选级联，完全选中时执行取消级联。
- `applySubtree()` 在级联时跳过 `forbidden` 节点自身；从祖先操作进入 `exception` 分支时跳过整个例外子树。
- 直接点击例外节点本身时，该次操作仍会作用于该节点及其普通后代，因此用户可以主动更新例外决策。
- `getFullyCheckedIds()` 只返回派生状态为 `checked` 的节点；半选父级通过 `getPartialIds()` 单独暴露，避免把混合状态误报为完整选中。

题目中的关键不变量由测试和浏览器脚本共同覆盖：

1. 对 `frontend` 执行全选后，可选子树计数为 `11/11`。
2. 单独取消 `vue3` 后，`frontend` 变为 `partial`，计数为 `10/11`，复选框 `indeterminate=true`。
3. 折叠 `frontend` 再展开，`checked` 快照完全一致。
4. 将 `vue3` 设为例外后，祖先“全选可选”不会重新选中它；直接点击 `Vue 3` 可恢复完整选中。
5. 禁止节点不能通过复选框操作，且不会被计入可选分母。

## 目录结构

```text
index.html
public/favicon.svg
src/
  main.ts
  App.vue
  styles.css
  data/tagTree.ts                 # 多层演示标签与关键场景 ID
  lib/tagTree.ts                  # 纯 TypeScript 树索引、派生状态和操作
  lib/tagTree.test.ts             # Vitest 关键语义测试
  composables/useTagSelector.ts   # Vue reactive 状态包装
  components/
    TagTree.vue                   # 树容器
    TagTreeNode.vue               # 递归节点、规则按钮和计数
    TagCheckbox.vue               # 原生 input + indeterminate 三态复选框
    KeyScenarioCard.vue           # 关键验收链路实时检查与复现按钮
    SelectedTagsPanel.vue         # 完全选中标签、统计和移除
    RuleInspectorPanel.vue        # 禁止/例外清单与状态 JSON
```

## 页面操作

- 点击标签前的复选框或标签名称：切换该节点及其可选子树。
- 点击节点左侧箭头：折叠/展开；该操作不修改选择。
- 行尾“禁止”：切换硬禁止规则；启用后复选框禁用。
- 行尾“例外”：切换例外覆盖；启用后该分支保留当前决策，不被祖先批量级联覆盖。
- 顶部工具栏：展开全部、折叠全部、全选可选、清空、重置。
- 右侧“查看实际状态 JSON”：实时检查 `checked`、`policies`、`expanded` 三组独立状态。

## 已执行验证

- `npm run typecheck`：通过。
- `npm test`：5 个测试全部通过。
- `npm run build`：通过，产出 `dist/`。
- 无头 Chromium + Playwright 真实点击验证：一键复现后 3 项验收检查全部通过；根节点 DOM 状态为 `checked=false`、`indeterminate=true`、`aria-checked="mixed"`；折叠/展开后计数仍为 `10/11`；禁止切换会禁用复选框；浏览器控制台无错误。

## 技术选择

- Vue 3 `<script setup>` + Composition API。
- TypeScript `strict`，使用 `vue-tsc` 做 SFC 类型检查。
- Vite 6 构建，Vitest 3 运行纯逻辑测试。
- 无 UI 组件库依赖，样式为原生 CSS + CSS 变量，响应式支持桌面和移动端。
