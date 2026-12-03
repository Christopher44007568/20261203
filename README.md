# 本地草稿恢复中心（Lit + TypeScript）

面向多个编辑会话的本地草稿恢复中心。所有数据保存在浏览器 `localStorage`，
不依赖后端；每个会话独立持久化最后焦点、筛选条件、未提交输入与带时间戳的版本历史。

## 功能与需求映射

- 多会话草稿：`DraftStore` 以独立 id 管理多个 `DraftSession`，恢复/丢弃单个会话不影响其它草稿。
- 最后焦点：编辑器获得焦点时更新 `lastFocus`，恢复中心按卡片展示相对时间。
- 筛选持久化：版本筛选关键字与匹配模式（包含/开头匹配）写入会话数据，刷新后保留。
- 未提交输入：文本框内容通过防抖写入 `pendingInput`，提交成功后清空；配额失败时自动回滚不丢失。
- 版本时间：每次提交生成带 `createdAt` 的 `DraftVersion`，版本数超限时修剪最旧版本。
- 恢复或丢弃：恢复中心每个草稿提供“恢复 / 导出 / 丢弃”，丢弃前二次确认。
- 恢复可回退：恢复旧版本前先把当前草稿存为“恢复前自动快照”，可一键撤销恢复，双向切换。
- 存储上限：超过 `storageLimitBytes` 时先给出可导出的清理候选，支持导出所选后再批量删除；
  写入抛 `QuotaExceededError` 时回滚内存状态并弹出清理对话框。

## 架构

- `src/types.ts`：会话、版本、清理候选与存储适配器类型。
- `src/lib/draft-store.ts`：核心存储层（CRUD、版本、恢复/回退、配额、导入导出、订阅通知）。
- `src/lib/format.ts`：相对时间、字节数与 JSON 下载工具。
- `src/components/session-editor.ts`：单会话编辑器、筛选与版本时间线。
- `src/components/recovery-center.ts`：草稿列表、存储用量、恢复/丢弃/导出入口。
- `src/components/cleanup-dialog.ts`：超限时的清理候选多选、导出与删除。
- `src/app-root.ts`：外壳组件，通过自定义事件连接组件与 `DraftStore`。

## 开发命令

```bash
npm install
npm run dev        # 本地开发
npm test           # Vitest 单元 + 组件 + 集成测试
npm run typecheck  # TypeScript 严格检查
npm run build      # 类型检查 + 生产构建
```

## 存储格式

`localStorage` 键 `draft-recovery-center:v1`，值为 `{ sessions: DraftSession[], restoredAt }`。
导出文件为同结构 JSON，可通过 `DraftStore.importSessions` 重新导入，重复 id 会自动重新分配。
