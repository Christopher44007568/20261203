# 20261203

Repository initialized for 20261203.

## 虚拟列表拖拽排序器（Svelte 5 + TypeScript）

支持十万条记录的固定行高虚拟列表，提供单选、多选拖动、跨视口自动滚动、
放置位置提示与一次撤销。核心算法与 UI 解耦，全部纯逻辑均有单元测试。

### 运行

```bash
npm install
npm run dev        # 开发服务器
npm test           # 49 个单元/组件测试
npm run check      # svelte-check 类型检查
npm run build      # 生产构建
```

### 交互

- 单击选择单行；Ctrl/⌘ 单击切换多选；Shift 单击选择区间。
- 在任意行上按下并移动超过 4px 进入拖拽；按下已选中行会拖动整组选择。
- 拖动到视口顶/底 64px 热区时按距离加速自动滚动，可跨整个十万行视口。
- 红色指示线显示放置边界；松开提交，按 Esc 或触发 `pointercancel` 取消。
- 工具栏“撤销”恢复最近一次提交前的顺序与选择（仅保留一层历史）。

### 正确性保证

- `src/lib/reorder.ts` 使用“块拆分 + 槽位”算法：拖动项按原始顺序整体移动，
  落点经过前缀和归一化，永远不会插入拖动块内部或跳过条目；首尾之外的
  边界与滚动位置都被钳制到合法范围。
- 拖拽会话（`src/lib/drag.ts`）保存按下瞬间的列表顺序与选择集合快照，
  取消时原样恢复，不产生历史记录。
- 虚拟窗口（`src/lib/virtual.ts`）只渲染视口附近约 30 个 DOM 行，
  内容总高度用占位元素撑出，滚动条与真实十万行列表一致。

### 目录

- `src/lib/reorder.ts` 前缀和、边界映射、槽位重排
- `src/lib/drag.ts` 拖拽会话、阈值激活、落点计算
- `src/lib/virtual.ts` 虚拟窗口计算
- `src/lib/auto-scroll.ts` 边缘自动滚动与滚动钳制
- `src/lib/selection.ts` 选择集合（单选/切换/区间）
- `src/lib/list-store.svelte.ts` Svelte 5 runes 状态模型与撤销栈
- `src/lib/VirtualList.svelte` 虚拟列表与指针事件、指示线
- `tests/` 纯逻辑与 happy-dom 组件测试
