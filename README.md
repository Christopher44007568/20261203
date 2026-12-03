# Route Trace

一个基于 React + TypeScript 的前端路由导航时间线实验台。它把跳转意图、导航开始、守卫决策、取消/完成，以及路由落地后的滚动与焦点恢复事件串成可检查的时间线。

## 运行

```bash
npm install
npm run dev
```

生产构建：

```bash
npm run build
npm run preview
```

## 演示路径

1. 从「总览」进入「工作区」，此时草稿默认是未保存状态。
2. 点击「尝试前往洞察」，导航会被 `dirty-state-guard` 拦截，时间线记录intent、start、guard、cancel。
3. 在守卫弹窗选择「放弃草稿并前往」，会生成第二条独立导航，并记录 guard pass、complete、scroll、focus。
4. 勾选任意两条记录并点击「对比两次导航」，查看首个关键分歧、阶段结果和恢复事件差异。

浏览器前进/后退也会被捕获，并在目标路由上执行滚动与标题焦点恢复。

## 结构

- `src/navigation/TimelineContext.tsx`：导航事务、守卫、路由恢复与事件存储。
- `src/navigation/TimelineInspector.tsx`：导航历史与事件流。
- `src/navigation/CompareDialog.tsx`：双导航 A/B 对比。
- `src/pages/`：用于产生真实路由跳转的四个演示页面。
