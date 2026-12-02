# 跨路由保留的批量操作会话

## 运行

```bash
npm install
npm run dev
```

## 设计要点

- **会话状态**：`src/session/BatchSessionContext.tsx` 用 Context + Reducer 管理
  已选 ID、未提交动作、预演结果、失效清单；状态变更后防抖写入
  `localStorage`（key: `batch-session:v1`，见 `src/session/sessionCache.ts`）。
- **跨路由/跨刷新恢复**：Provider 挂载时读取快照 → 调用
  `fetchRecordsByIds(selectedIds)` 按记录 ID 回源校验，命中记录进入
  `recordCache`，选择集按 ID 原样恢复。
- **失效清单**：回源校验缺失的 ID（如记录已被他人删除）不静默丢弃，
  而是进入 `invalid` 清单并标注原因与检测时间；对应预演条目标记为
  “记录已被删除”。可在“批量会话”页手动移出清单或重新校验。
- **清空缓存不删业务数据**：`clearCache()` 仅 `localStorage.removeItem`
  并重置会话状态；业务数据只存在于 `src/api/mockServer.ts` 的模块级
  “数据库”中，只能通过“提交”动作或显式的“模拟外部删除”改变。
- **预演与提交**：预演 `dryRunAction` 只计算 diff 不写入；提交
  `commitAction` 才真正修改业务数据，提交时再次发现缺失记录也会进失效清单。

## 验证路径

1. 列表页勾选若干记录 → 添加“批量关闭”动作 → 切到“批量会话”页预演。
2. 刷新浏览器：选择集、动作、预演结果全部恢复。
3. 回到列表页对某条已选记录点“删除”（模拟外部删除）→ 到会话页点
   “重新校验选择集”：该记录进入失效清单。
4. 点“清空会话缓存”：会话重置，但列表页业务数据保持不变。
