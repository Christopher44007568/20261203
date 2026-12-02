# 20261203

Repository initialized for 20261203.

## 离线应用版本检测与更新提示（React + TypeScript）

### 运行

```bash
npm install
npm run dev      # 开发
npm run build    # 构建（tsc + vite）
npm run preview  # 预览产物
npm test         # 状态机单元测试（Node 内置 test runner）
```

### 更新链路

1. **版本生成**：`vite.config.ts` 每次构建生成唯一版本号（`包版本+构建哈希`），
   同时注入客户端 `__APP_VERSION__`、写入 `version.json`、替换 `sw.js` 占位符，
   三处同源，保证更新完成后静态资源版本与页面提示一致。
2. **检测**：`src/pwa/updater.ts` 注册 SW 并监听 `updatefound`，
   结合定时轮询 / 页面可见时 `registration.update()` + `version.json` 比对。
3. **状态机**：`src/pwa/updateMachine.ts` 区分
   `cached`（后台已缓存）、`waiting`（等待激活）、`failed`（更新失败，可重试）。
4. **提示**：`src/components/UpdatePrompt.tsx` 提供“立即更新 / 稍后更新”。
   - 点击“稍后更新”按版本号持久化忽略，同版本不再重复弹窗，仅保留悬浮入口；
   - 页面有未保存编辑（`src/pwa/editing.ts`）时不强制刷新，仅提示稍后手动更新；
   - 激活后 `controllerchange` 触发一次性刷新，刷新后客户端版本与清单一致才视为完成。
