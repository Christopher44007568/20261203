# 20261203

Repository initialized for 20261203.

## 存储降级面板（Lit + TypeScript）

本地快照存储接近容量上限时的降级面板 Demo，提供三种恢复策略：

1. **导出**：将全部未导出版本导出为 JSON 文件并标记；
2. **清理快照**：勾选清理候选释放空间——唯一/最新未导出版本受保护，不会出现在候选中；
3. **仅保留未提交内容**：删除全部快照只留当前草稿，存在未导出版本时禁用。

核心不变量（见 `test/degradation.test.ts`）：

- 空间不足时保存失败，状态绝不显示"已保存"，草稿保留、失败操作入队；
- 清理候选绝不包含唯一未导出版本（`canDeleteSnapshot` 硬校验兜底）；
- 释放空间后自动重试失败操作，当前草稿可继续编辑与保存。

```bash
npm install
npm run dev    # 启动 Demo
npm test       # 运行不变量测试
npm run build  # 类型检查 + 构建
```
