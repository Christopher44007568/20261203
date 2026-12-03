# Lit + TypeScript 超长文档大纲树

一个可直接运行的 Lit 3 + TypeScript + Vite 示例：左侧是支持多级折叠、搜索过滤、拖放改层级和键盘操作的超长大纲；右侧是同一份树模型渲染出的正文。大纲与正文通过稳定节点 ID 双向定位，拖放跨级时正文真实标题标签与层级同步变化。

## 运行

```bash
npm install
npm run dev
```

开发服务器默认地址：<http://127.0.0.1:5173/>。

其他命令：

```bash
npm run typecheck   # TypeScript 严格检查
npm test            # Vitest 树模型单元测试
npm run build       # 类型检查 + 生产构建
npm run preview     # 预览 dist
npm run e2e         # Playwright + 本地 Vite 的端到端回归
```

E2E 使用 `playwright-core` 和本机 Chromium。若 Playwright 找不到浏览器，可执行 `npx playwright install chromium`，或设置 `PLAYWRIGHT_BROWSERS_PATH` 指向已有浏览器缓存。

## 核心交互

- **多级折叠**：`role="tree"` / `role="treeitem"`、`aria-level`、`aria-expanded`；支持全部展开、全部折叠和逐节点展开。
- **搜索过滤**：按标题模糊匹配，自动保留匹配节点的祖先路径并高亮关键词；结果计数显示在大纲工具栏。
- **清空后定位**：点击搜索结果会设置稳定 `activeId`、展开祖先路径并滚动正文；点击清空按钮或按 `Esc` 后恢复完整树，焦点回到原大纲行，正文仍定位同一 ID。
- **拖放改层级**：拖动左侧 `⠿` 手柄，根据指针位置显示 `before` / `after` / `inside` 指示线；`inside` 成为目标子级，`before/after` 成为目标同级。放置前校验循环依赖和 H1–H6 深度上限。
- **正文层级联动**：树深度即正文标题级别（根为 `h1`，最深为 `h6`）。移动跨级节点时，整棵子树深度统一平移，正文从 `<h1>…<h6>` 重新渲染。
- **双向定位与滚动同步**：点击/键盘选择大纲时，正文容器按标题相对位置瞬时滚动；正文滚动用 `requestAnimationFrame` 合并计算当前标题，并反向更新大纲选中项、展开路径和 `scrollIntoView({ block: "nearest" })`。
- **键盘焦点**：采用 roving tabindex，只有当前节点为 `tabindex="0"`。`↑/↓` 移动并同步正文，`→/←` 展开折叠或移动到父/子节点，`Home/End` 跳转，`Enter/Space` 定位；`Alt+↑/↓` 排序，`Alt+←/→` 升级/降级；全局按 `/` 聚焦搜索框。

## 代码结构

- `src/core/types.ts`：树节点、可见行、拖放计划和标题级别工具类型。
- `src/core/document-data.ts`：确定性生成 1236 个标题、最深六级的超长中文文档。
- `src/core/outline-model.ts`：遍历、搜索视图、折叠路径、拖放计划、不可变移动和键盘层级命令。
- `src/components/outline-panel.ts`：搜索框、树形可见行、键盘导航、HTML5 拖放指示和焦点恢复。
- `src/components/document-view.ts`：递归渲染真实 `h1–h6`、命令式滚动定位和 rAF 滚动侦测。
- `src/components/app-root.ts`：持有唯一树状态，串联事件、状态消息、清空查询恢复和双向同步。
- `src/styles.ts`：Lit Shadow DOM 内的设计令牌、大纲、正文和应用布局样式。
- `src/core/outline-model.test.ts`：搜索恢复、跨级移动、子树级别平移、循环/深度限制和键盘命令测试。
- `scripts/e2e-check.mjs`：22 项浏览器回归，覆盖题述关键路径和真实原生拖放。

## 已验证

- `npm run typecheck` 通过。
- `npm test`：7 个模型测试全部通过。
- `npm run build`：生产构建成功。
- `npm run e2e`：22 项端到端检查全部通过，包括“搜索唯一深层标题 → 点击结果 → 清空查询 → 焦点/大纲/正文仍为原标题”，以及“拖放 `outline-node-0005` 到 `outline-node-0003` 内部后，该节点正文由 `H5` 变 `H4`、子节点由 `H6` 变 `H5`”。
