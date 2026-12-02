# 进度暂停器（Svelte 5 + TypeScript）

协调 **计时、轮询、动画** 的统一暂停器，覆盖三类暂停原因并完整记录暂停日志：

- `manual`：用户手动暂停/恢复
- `hidden`：页面隐藏（`visibilitychange`）与 bfcache（`pagehide` / `pageshow`）
- `sleep`：系统休眠/恢复（心跳检测墙上时间与单调时钟的漂移）

## 核心保证

- **恢复后无负值、无瞬间跳跃**：有效时长 `elapsedMs` 基于单调时钟锚点计算，
  暂停区间用区间并集（union）扣除，重叠的多种暂停原因只扣一次，结果单调递增且 `>= 0`。
- **暂停期间不发轮询**：`PollingCoordinator` 在任意暂停原因激活时停止调度，
  恢复后重新对齐定时器并至多补一次请求，杜绝瞬间连发。
- **动画无跳变**：`AnimationCoordinator` 直接调用 WAAPI 的 `pause()` / `play()`，
  冻结在当前帧、从同一帧继续。
- **手动与系统暂停可区分**：原因以集合形式并存（如手动暂停期间又休眠），
  恢复单个原因不影响其他仍然激活的原因；每次暂停都写入带原因和时间戳的日志。
- **休眠检测不误伤后台限流**：浏览器后台定时器限流会同时拖慢两个时钟，
  只有墙上时钟相对单调时钟出现超过阈值（默认 20s）的漂移才判定为系统休眠。

## 目录结构

```
src/lib/pauser/
  types.ts                 # PauseReason / PauseSegment / PauserSnapshot 等类型
  clock.ts                 # 时钟抽象与区间并集 unionDuration
  PauseController.ts       # 框架无关的核心：暂停状态、心跳休眠检测、计时扣减
  pauser.svelte.ts         # Svelte 5 runes 封装（$state 快照）
  polling.svelte.ts        # 轮询协调器
  animation.svelte.ts      # WAAPI 动画协调器
  ticker.svelte.ts         # requestAnimationFrame 计时驱动
  *.test.ts                # Vitest 单元测试（13 个用例）
src/lib/components/        # 计时、轮询、动画、日志等演示组件
src/App.svelte             # 演示页（含“模拟系统休眠”按钮）
```

## 常用命令

```bash
npm install
npm run dev       # 本地开发
npm run check     # svelte-check 类型检查
npm test          # Vitest 单元测试
npm run build     # 生产构建
```

## 设计要点

- **双时钟模型**：`performance.now()`（单调，负责计时）+ `Date.now()`（墙钟，
  负责休眠检测与日志展示）。兼容挂起期间单调时钟继续前进的平台，休眠时折叠锚点，
  休眠区间仍由日志并集统一扣除，两种时钟语义下结果都正确。
- **可注入依赖**：`PauseController` 的时钟与定时器均可通过构造参数替换，
  因此休眠、重叠暂停等场景可在测试中确定性复现。
- **事件 + 快照**：控制器派发 `pause` / `resume` / `sleep-detected` 事件，
  轮询器与动画协调器订阅事件即可联动，业务层只需读取不可变快照。
