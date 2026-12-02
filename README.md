# 双栏转移选择器（Dual-Column Transfer Selector）

基于 **Svelte 5（runes）+ TypeScript + Vite** 的万级项目双栏转移选择器。左右两栏是对称的
「候选池 / 已选项目」，均支持**分组折叠、搜索、虚拟滚动、多选、键盘操作与 HTML5 拖放**；
键盘与拖放走同一个事务内核，搜索隐藏的选择不会丢失，批量转移具备原子性与失败回滚。

## 能力一览

- **12,000 个本地项目 / 12 个分组**：确定性种子生成，`public/data/projects.json`（约 2.4 MB）
  由 `scripts/gen-data.ts` 从同一套生成器产出；运行时优先 fetch 本地 JSON，失败时回退到内置
  同构生成器。无任何远程请求。
- **虚拟滚动**：分组头（38px）与项目行（42px）固定高度，累计偏移 + 二分窗口 + 200px overscan，
  任意滚动位置只渲染约 20–40 行 DOM；`ResizeObserver` 自适应高度，键盘光标自动滚动入视。
- **分组**：按 12 个业务分组渲染，组头可折叠/展开、一键全部折叠/展开；搜索时强制展开并按
  组名/项目名/编号/负责人/标签匹配，命中组名则展示整组。
- **搜索与选择解耦**：选择集合按项目 `id` 保存在 store 中，与查询词、折叠状态、虚拟窗口无关；
  被过滤/折叠隐藏的已选项始终保留，转移时按权威选择集合整批处理。
- **多选与键盘模型**：点击行/勾选框切换；`Shift+点击/方向键` 区间追加；`Ctrl/⌘+A` 选中全部
  筛选结果；`空格` 切换光标；`Enter` 转移（有选择转移整组选择，无选择转移光标项）；
  左栏 `→`、右栏 `←` 方向键直接转移；`Ctrl/⌘+Z` 撤销；`Esc` 清搜索/清选择；`?` 打开帮助。
- **拖放一致性**：行可拖拽；拖起已选项携带整组选择，拖起未选项只携带自身——与键盘 Enter 的
  `resolveMoveIds` 规则完全相同，最终都调用 `store.transfer(ids, from)`。
- **事务化批量转移**：`src/lib/transfer/core.ts` 先去重、校验全部 id 存在且位于源栏，再构造
  下一状态；`runTransferTransaction` 按 `plan → 快照 → 原子提交 → 本地持久化校验` 执行，
  持久化失败自动回滚快照。id 是唯一键且批次去重，结构上不可能产生重复行或半完成分布。
- **可靠性实验面板**：页头「可靠性实验」可注入一次性/持续故障，演示本地写入失败时整批回滚；
  成功转移会写入 `localStorage`，刷新后恢复布局；「重置数据」恢复初始分布。
- **可访问性**：`listbox/option` + `aria-activedescendant` + `aria-selected`，组头为真实
  button，焦点样式与 `prefers-reduced-motion` 支持。

## 快速开始

```bash
npm install        # 依赖已随仓库安装时可跳过
npm run gen:data   # （可选）重新生成 public/data/projects.json
npm run dev        # 开发服务器（默认 http://127.0.0.1:5173，端口占用自动顺延）
npm run build      # svelte-check 类型检查 + 生产构建到 dist/
npm run preview    # 预览生产构建（http://127.0.0.1:4188）
npm test           # Vitest 单元/集成测试（34 个用例）
npm run check      # 仅运行 svelte-check
```

> 本环境的 npm 需绕过失效的代理变量：`env -u HTTP_PROXY -u HTTPS_PROXY -u http_proxy -u https_proxy -u ALL_PROXY -u all_proxy npm install`。

## 验证结果

- `npm run check`：0 errors / 0 warnings；`npm run build`：成功（JS gzip ≈ 30.6 KB，数据不进包）。
- `npm test`：4 个测试文件、34 个用例全部通过，覆盖事务计划/回滚、共享 id 解析规则、
  分组/过滤/虚拟窗口数学、12k 性能、store 故障回滚与选择保持（jsdom）。
- Playwright + 缓存 Chromium 端到端冒烟（27 项检查全部通过，控制台无错误）：
  12k 加载、虚拟窗口行数、滚到底、搜索过滤、搜索隐藏后选择保留、键盘 Enter 整批转移、
  右栏键盘回退、合成与原生 HTML5 拖放（单选/整组）、故障注入后计数与选择完全回滚、
  `localStorage` 刷新恢复、帮助弹窗。

## 目录结构

```
src/
  App.svelte                     # 应用外壳：页头统计/可靠性实验室/全局快捷键/状态栏
  app.css                        # 设计令牌与全局样式
  lib/
    types.ts                     # Side / Group / Project / Dataset 类型
    data/dataset.ts              # 确定性 12k 生成器 + 本地 JSON 加载（含回退）
    transfer/
      core.ts                    # 纯函数事务内核：去重/校验/计划/快照回滚/共享解析
      rows.ts                    # 分组拍平、搜索过滤、固定高度虚拟窗口与滚动数学
      store.svelte.ts            # Svelte 5 runes store：状态、转移编排、持久化、故障注入、撤销、Toast
      *.test.ts                  # Vitest 测试
    components/
      VirtualList.svelte         # 通用虚拟滚动视口（ResizeObserver、窗口计算、滚动入视）
      TransferPanel.svelte        # 单侧面板：搜索/分组/多选/键盘/拖放（左右复用）
      TransferBar.svelte         # 中间批量转移按钮（计数与禁用态）
      ToastHost.svelte           # 操作反馈
      HelpDialog.svelte          # 快捷键与保证说明
  scripts/gen-data.ts            # 生成 public/data/projects.json
  public/data/projects.json      # 本地数据集快照（12,000 项目）
```

## 关键不变量

1. 每个项目 id 在 `locations` 中恰好有一个 side；转移只改 side，不新增/复制实体。
2. 批次先 `dedupeIds` 再全量前置校验；任一 id 不满足条件则不产出提交。
3. 提交是单次状态替换；持久化/校验失败用批次前快照整体回滚（含选择集合）。
4. 键盘与拖放使用同一个 `resolveMoveIds(selection, anchor)` 与 `store.transfer`，结果必然一致。
5. 选择集合独立于查询/折叠/虚拟窗口，搜索只改变可见行，不改变选择权威集合。
