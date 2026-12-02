# 多标签页状态同步（Svelte 5 + TypeScript）

从零实现的跨标签页状态同步层：主题、选择项、草稿三类字段支持**同步（sync）**
与**隔离（isolated）**两种策略，三个标签页并发修改可收敛，隔离字段不被同步
消息覆盖，关闭来源标签页后其他页面与持久化存储仍保留最终值。

## 运行

```bash
npm install
npm run dev        # 打开 http://localhost:5173，再复制 URL 开 2~3 个标签页
npm test           # Vitest：12 个用例覆盖 HLC、收敛、隔离、持久化
npm run check      # svelte-check 类型检查
npm run build      # 生产构建
```

## 架构

```
组件 (Svelte 5 runes)
  └─ SyncedState / SyncedField        src/state/synced-state.svelte.ts
       └─ SyncEngine（框架无关）       src/sync/engine.ts
            ├─ HybridLogicalClock      src/sync/hlc.ts
            ├─ Transport              src/sync/types.ts（BroadcastChannel / 内存总线）
            └─ KVStore                localStorage（同步值）/ sessionStorage（隔离值）
```

### 收敛机制

- 每个同步字段独立做 Last-Write-Wins，信封 `{ key, value, stamp }` 携带 HLC 时间戳。
- HLC 比较顺序：物理毫秒 `ts` → 同毫秒逻辑计数 `count` → 节点 id 平局裁决，
  全序确定，因此任意并发写入后所有副本对“谁赢”结论一致，状态必然收敛。
- 收到远端信封先 `observe` 推进本地时钟，再仅在远端时间戳更新时覆盖；
  迟到的旧消息不会回退状态。
- 新标签页打开时广播 `hello`，在线页回复 `snapshot`，新页据此获得既有收敛状态。

### 同步 / 隔离策略

- 策略本身也以 HLC 信封做 LWW 同步，所有标签页对字段策略保持一致认知。
- `sync`：写入落入 `localStorage`（键 `mts:v:<field>`）并经 BroadcastChannel 广播。
- `isolated`：写入仅进入本标签页 `sessionStorage`（键 `mts:i:<nodeId>:<field>`），
  不广播、不触碰共享存储；任何远端消息都无法覆盖它。切回同步时共享值原封不动，
  在冻结值基础上继续收敛。

### 关闭来源标签页

- 同步值保存在共享的 `localStorage`，与标签页生命周期无关；关闭来源页后，
  其他页面内存中保留最终值，重新打开的页面也能从存储恢复。
- 隔离值在按标签页隔离的 `sessionStorage` 中，随标签页关闭销毁，不污染共享状态。

## 关键文件

- `src/sync/hlc.ts`：混合逻辑时钟与全序比较。
- `src/sync/engine.ts`：LWW 合并、策略切换、hydrate、snapshot 协议。
- `src/sync/browser-transport.ts`：BroadcastChannel 适配器。
- `src/sync/presence.ts`：在线标签页心跳探测（演示用）。
- `src/sync/testing.ts`：内存总线 / 手动投递传输 / 内存 KV，供无浏览器测试。
- `src/state/`：字段配置、浏览器引导与 Svelte runes 绑定。

## 测试覆盖

- `hlc.test.ts`：同毫秒计数递增、observe 防回退、全序比较。
- `engine.test.ts`：三标签页并发收敛、乱序旧消息不覆盖、新页 snapshot 追平。
- `engine-strategy.test.ts`：隔离写入不广播且不被覆盖、切回同步继续 LWW、
  策略信封同步、隔离值/同步值分别落入私有与共享存储。
- `persistence.test.ts`：来源标签页销毁后最终值仍在共享存储并可被新页恢复、
  隔离值随私有存储销毁。
