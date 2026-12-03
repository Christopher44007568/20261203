# 联动分页控制器（Vue 3 + TypeScript）

一个与 URL、筛选条件、跨页选择状态双向联动的复杂分页控制器。所有样例数据与应用状态均保存在
浏览器 `localStorage`，无需后端。

## 功能特性

- **URL 双向联动**：页码 `p`、页大小 `s`、关键词 `q`、分类 `cat`、状态 `st`、优先级 `pr`、
  排序 `sort`、总数模式 `m` 全部同步到地址栏；翻页与筛选进入 `history` 栈，支持浏览器前进 / 后退。
- **刷新恢复**：刷新页面后从 URL 参数 + `localStorage` 缓存还原整组状态（URL 优先于缓存）。
- **跨页选择**：选择以记录 id 集合持久化到 `pager-lab:selection:v1`，翻页、改筛选、刷新后仍保留；
  底部操作坞支持仅看已选、导出 CSV、批量删除、单项移除与清空。
- **结果缩减回收**：数据缩减或筛选导致当前页码越界时，自动钳制到最后有效页，弹出提示并把键盘焦点
  移回该页码按钮。
- **未知总数模式**：接口仅返回 `hasNext`，页码越界时通过指数扩张上界 + 二分探测（`O(log n)` 次空页
  探测）找回最后有效页。
- **页大小切换**：按当前第一条可见记录的索引换算新页码，保持浏览位置连续。
- **移动端折叠**：窄屏下表格切换为卡片列表，分页条折叠为紧凑头 + 可展开面板（页码、页大小、跳转）。
- **本地数据工具**：一键模拟结果缩减（固定种子删除 55%）、恢复 248 条初始样例、查看本地存储占用、
  复制当前 URL。

## 本地存储键

| 键 | 内容 |
| --- | --- |
| `pager-lab:records:v1` | 248 条确定性种子生成的样例工单（缩减 / 删除 / 恢复均写回此键） |
| `pager-lab:state:v1` | 跨页保留的已选 id 集合，以及筛选、页大小、总数模式、仅看已选等 UI 状态缓存 |

## 开发与构建

```bash
npm install
npm run dev        # 启动开发服务器
npm run build      # 类型检查 + 生产构建
npm run preview    # 预览构建产物
```

## 端到端验证

验证脚本基于 Playwright，需要先 `npx playwright install chromium`，并在 `5217` 端口启动开发服务器：

```bash
npx vite --port 5217 --strictPort
node e2e/verify.mjs        # 36 项主流程检查
node e2e/verify-extra.mjs  # 13 项深度链接 / 仅看已选 / 全选边界检查
node e2e/verify-restore.mjs # 10 项刷新恢复与 URL/缓存优先级检查
```

## 目录结构

```
src/
  components/          FilterBar / PaginationBar / RecordList / SelectionDock / SidePanel / ToastStack
  composables/         useUrlState（URL 同步）、usePaginationController（核心控制器）、useLocalStore
  data/sampleData.ts   种子随机样例生成与固定种子缩减
  services/queryService.ts  筛选排序、分页查询、未知总数二分探测
  types.ts             领域类型与枚举常量
```
