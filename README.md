# 评论线程树（Comment Thread Tree）

长评论线程树，技术栈 **Svelte 5（runes）+ TypeScript + Vite + Vitest**。

## 功能

- **折叠 / 展开子线程**：每个有子回复的节点可独立折叠，折叠后子树整体卸载；支持全部展开 / 全部折叠。
- **折叠期间新回复提示**：折叠状态下收到新回复（手动发送或“模拟新回复”推送），节点头部出现带脉冲动画的「N 条新回复」徽标；新回复数会沿所有折叠的祖先节点冒泡统计，重新展开即清零。
- **按未读筛选**：开启“只看未读”后，不含任何未读评论的分支整体隐藏，未读节点的祖先链保留；支持一键全部已读。
- **跳转父评论**：任意非根节点可跳转到父评论，自动展开沿途祖先链、平滑滚动定位并高亮目标。
- **草稿与选区保持**：回复草稿按评论 id 存入全局 store，连同光标位置、文本选区与选区方向一起持久化；折叠子线程、切换未读筛选导致组件卸载后，重新展开时编辑器自动恢复，文本与选择位置不丢失。状态同时防抖写入 `localStorage`，刷新页面后仍然保留。

## 关键设计

| 关注点 | 实现 |
| --- | --- |
| 树数据 | `src/lib/thread.ts` 纯函数：扁平数据建树、祖先路径、子树未读统计、折叠/筛选扁平化视图 |
| 全局状态 | `src/lib/comment-store.svelte.ts`：rune class 单例，管理折叠集合（`$state.raw` 不可变替换）、草稿、新回复计数、跳转目标 |
| 递归渲染 | `src/lib/CommentItem.svelte` 自引用递归组件，折叠与未读筛选通过 `{#if}` 控制挂载 |
| 草稿保持 | `src/lib/persist-textarea.ts` action：挂载时恢复 `value` 与 `setSelectionRange`，输入 / 选区变化 / 失焦 / 销毁时回写 store |
| 持久化 | store 变更后 200ms 防抖序列化到 `localStorage`，测试可用 `flushPersist()` 同步落盘 |

## 常用命令

```bash
npm run dev      # 本地开发
npm run check    # svelte-check 类型检查
npm test         # vitest 全量测试（26 个用例）
npm run build    # 类型检查 + 生产构建
npm run preview  # 预览构建产物
```

## 测试覆盖

- `src/lib/thread.test.ts`：建树、孤儿节点、祖先路径、子树统计、折叠与未读筛选的扁平视图。
- `src/lib/comment-store.test.ts`：折叠新回复计数与冒泡、草稿读写、空回复拦截、跳转展开祖先链、未读统计、localStorage 持久化。
- `src/comment-thread.test.ts`：组件级交互，包含折叠徽标显隐、折叠再展开后草稿与选区恢复、未读筛选、跳转父评论、发送回复清空草稿。

## 目录

```
src/
  App.svelte                     # 页面与工具栏
  main.ts                        # 挂载入口
  lib/
    types.ts                     # 类型定义
    thread.ts                    # 线程树纯函数
    seed.ts                      # 模拟评论数据
    comment-store.svelte.ts      # rune class 中央状态
    persist-textarea.ts          # 草稿/选区保持 action
    CommentItem.svelte           # 递归评论节点
    ThreadTree.svelte            # 线程树容器
    *.test.ts                    # 单元与组件测试
```
