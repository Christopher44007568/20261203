# Shortcut Scope Studio

浏览器内全局快捷键冲突配置器，使用 React 18 + TypeScript + Vite 实现。应用索引命令、作用域和默认键位，支持组合键录入、真实 `KeyboardEvent` 传播模拟，以及全局、页面、弹窗三级覆盖。

## 运行

```bash
npm install
npm run dev
```

生产构建与本地预览：

```bash
npm run build
npm run preview
```

核心单元测试：

```bash
npm test
```

## 功能

- **命令索引**：内置 18 条命令和 5 个作用域，支持按标题、ID、关键词、作用域或键位搜索。
- **作用域模型**：
  - `global`：命令面板、主题、帮助、配置器搜索，常驻解析。
  - `page:editor` / `page:dashboard`：切换页面并聚焦对应沙箱表面后生效。
  - `modal:palette` / `modal:settings`：弹窗打开时优先于底层页面，关闭后恢复触发元素焦点。
- **组合键录入**：支持文本 notation 和“录制按键”；录制时读取 `KeyboardEvent.code` 与修饰键状态。
- **规范化规则**：
  - 修饰键固定顺序：`Ctrl → Alt → Shift → Meta`。
  - `cmd`、`⌘`、`win` 归一为 `Meta`；`option` 归一为 `Alt`。
  - 字母主键统一大写，例如 `shift+ctrl+k` 规范化为 `Ctrl+Shift+K`。
- **冲突阻断**：同一作用域内，候选组合与其他命令的默认或已保存生效键位重复时，行内显示冲突命令并禁用保存；Store 保存前再次检测。
- **覆盖撤回**：支持单命令撤回和整个作用域撤回；删除持久化覆盖后立即回退默认键位，并把焦点恢复到录入控件或作用域配置标题。
- **传播实验室**：可选择 `window`、`document`、`#root`、输入框、页面表面或弹窗节点，创建可冒泡、可取消的合成 `KeyboardEvent`，逐跳记录捕获/目标/冒泡路径，并显示统一引擎的匹配结果。
- **可观察控制台**：记录真实按键和合成事件的目标、规范化组合、命中命令/作用域、`preventDefault`，以及弹窗和撤回导致的焦点轨迹。
- **持久化与主题**：覆盖配置和明暗主题保存在 `localStorage`；首帧前恢复主题，避免闪烁。

## 目录

```text
src/
  keybinding/
    normalization.ts   # 组合键解析、规范化、KeyboardEvent 转换
    types.ts           # 命令、作用域、覆盖、事件记录类型
    catalog.ts         # 命令/作用域/默认键位索引
    binding.ts         # 生效键位、同作用域冲突、作用域栈解析
    engine.ts          # window keydown 统一引擎
    *.test.ts          # 核心规则单测
  simulator/
    propagation.ts     # 合成事件构造与 DOM 传播路径追踪
  state/
    store.ts           # 应用状态、持久化、命令面板过滤
    commandExecutor.ts # 命令副作用
    AppProvider.tsx    # React Context 与动作
  components/          # 配置器、沙箱、弹窗、实验室、控制台
  App.tsx
  main.tsx
  styles.css
public/favicon.svg
```

## 验证

- `npm test`：12 个 Vitest 用例覆盖规范化、别名、事件码、同作用域冲突、跨作用域允许重复、优先级、默认回退和持久化清洗。
- `npm run build`：TypeScript 严格检查与 Vite 生产构建通过。
- 已使用 Playwright + 无头 Chromium 执行端到端冒烟：`Ctrl+K` 打开命令面板、面板执行主题命令、冲突时保存禁用、合法覆盖写入 `localStorage`、撤回作用域后默认键位与焦点恢复、页面快捷键执行、传播时间线生成、设置弹窗关闭后焦点恢复，且浏览器控制台无错误。

## 说明

合成事件的 `isTrusted` 为 `false`，但仍会经过正常 DOM 传播并触发页面监听器；浏览器保留快捷键（如刷新）不在模拟范围内，应用默认键位均选择可在页面内安全拦截的组合。
