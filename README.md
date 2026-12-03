# 网络状态统一管理（Svelte + TypeScript）

统一建模浏览器 **在线 / 慢网络 / 重连中 / 离线** 四种状态，区分 **全局断网** 与
**单次请求失败**，并管理离线期间的操作队列与用户提示。

## 快速开始

```bash
npm install
npm test        # 29 个单元测试
npm run check   # svelte-check 类型检查
npm run dev     # 本地开发
npm run build   # 生产构建
```

## 核心设计

### 1. 四态状态机（`src/lib/network/stateMachine.ts`）

| 状态 | 含义 | 自动重试 |
| --- | --- | --- |
| `online` | 浏览器在线且探测在阈值内成功 | 允许 |
| `slow` | 网络可用，但探测/请求时延超阈值 | 允许 |
| `reconnecting` | 浏览器在线但探测连续失败（服务不可达） | 禁止 |
| `offline` | `navigator.onLine === false`，全局断网 | 禁止 |

- 纯函数归约器，**相同状态的重复事件不产生 transition**，从源头消除重复通知。
- 探测失败需连续达到 `failureThreshold`（默认 2）次才升级为 `reconnecting`，过滤抖动。
- 浏览器 `online` 事件只进入 `reconnecting`，必须探测成功才确认恢复，保证
  **提示状态与真实服务状态一致**。

### 2. 全局故障 vs 单次请求失败（`src/lib/network/httpClient.ts`）

- `RequestError.kind`
  - `network`：断网/DNS/超时等网络层失败，结合当前快照标记 `isGlobalOutage`。
  - `http`：服务器有响应但状态码非 2xx，属于单次请求失败，`isGlobalOutage` 恒为 `false`。
  - `aborted`：调用方主动取消。
- 仅 `GET/HEAD/OPTIONS` 安全请求允许有限自动重试（默认 1 次）；
  `POST/PUT/PATCH/DELETE` 等危险操作 **绝不自动重试**。

### 3. 操作队列（`src/lib/network/operationQueue.ts`）

- 按幂等 `key` 去重，相同操作重复触发只保留一条。
- 网络恢复后 `flushSafe()` 只自动放行安全操作。
- 危险操作恢复后保留在队列，必须用户点击 **确认执行**（`confirmedByUser`）才能运行。
- 失败操作停留在 `failed` 状态并保留错误信息，不静默重试。

### 4. 提示去重（`src/lib/network/notifications.ts` + `coordinator.ts`）

- 通知按 `topic` 收敛：同主题连续事件只替换内容并重置计时，不叠加 toast。
- 断网/重连/慢网络使用同一个粘性横幅主题 `connectivity`，恢复时关闭并弹出一次性
  “网络已恢复”提示。
- UI 层 `ConnectivityBanner` 始终只渲染一个横幅节点，状态切换仅更新样式与文案。

## 目录结构

```
src/lib/network/      状态机、连通性 store、HTTP 客户端、队列、通知、协调器
src/lib/mock/         模拟后端与网络环境（正常/慢/故障/断网四模式）
src/lib/components/   横幅、Toast、队列面板
test/                 状态机、队列、通知、HTTP、控制器与协调器测试
```

## 演示建议

1. 打开页面后切换到 **全局断网**，发送消息（POST）与刷新列表（GET），观察入队。
2. 反复点击同一模式，确认横幅与 toast 不重复、不叠加。
3. 切回 **正常网络**：GET 自动执行，POST 仍需手动确认。
4. 点击 **触发单次 400**，观察仅出现请求级错误提示，全局横幅保持“在线”。
5. 切换 **慢网络**，探测延迟超过 3 秒后横幅变为“慢网络”。
