# 前端性能预算分析器（Svelte + TypeScript）

按页面和交互记录导航耗时、长任务（Long Task）、布局偏移（CLS）和输入延迟（INP），
与可配置的本地预算及本地基线比较。所有数据仅保存在浏览器中。

## 快速开始

```bash
npm install
npm run dev        # 开发服务器
npm test           # 单元 / 集成测试（Vitest + jsdom）
npm run check      # svelte-check 类型检查
npm run build      # 生产构建
npm run preview    # 预览构建产物
```

> 当前环境的全局代理不可用，安装依赖时需绕过代理：
> `env -u http_proxy -u https_proxy -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY -u all_proxy npm install`

## 采集的指标

| 指标 | 数据来源 | 预算默认值 |
| --- | --- | --- |
| 导航耗时 `navDuration` | Navigation Timing（`loadEventEnd - startTime`） | 3000 ms |
| 长任务 `longTask` | `PerformanceObserver('longtask')`，取最大单任务耗时 | 200 ms |
| 布局偏移 `cls` | `PerformanceObserver('layout-shift')`，排除 `hadRecentInput`，分数累加 | 0.1 |
| 输入延迟 `inp` | `PerformanceObserver('event')`，按 `interactionId` 聚合取最差交互 | 200 ms |

每个页面四个指标各自独立判定，状态分为四类并分别展示：

- **达标（ok）**：采集成功且数值在预算内；
- **预算超标（exceeded）**：采集成功但数值严格大于预算，顶部统计卡与表格徽章双重提示；
- **缺少采集（missing）**：浏览器不支持对应 API，或整个会话在该页面没有任何条目；
- **采集失败（failed）**：API 存在但观测过程抛错 / 回调异常，失败明细在独立的“采集失败”面板列出。

“缺少采集”和“采集失败”是两条互斥路径：先查失败记录，再查 API 支持情况，最后才判无条目，
判定逻辑见 `src/lib/collector.ts` 的 `resolveMetric`。

## 会话隔离（切换记录不混入旧会话数据）

- 每次开始采集生成全新 `runId`，并清空 `sessionStorage` 中的活动标记与实时缓冲；
- 实时缓冲 `LiveBuffer` 携带 `runId`，采集器构造时校验 id，不匹配直接抛错
   （`LiveBuffer 属于其他测试会话，拒绝混入当前会话`）；
- 页面整页重载后，仅当 `sessionStorage` 中的活动 id 与缓冲 id 一致时才恢复会话，
   `sessionStorage` 标签页关闭即失效，杜绝跨会话串数据；
- 历史记录通过 `upsertRun` 按 id 整体替换，其他记录原样保留；
- 视图层的 `selectedRun` 严格按 `selectedRunId` 查找，切换记录时只渲染该 id 的快照，
   进行中的采集缓冲在落库前不会进入任何历史视图。

## 本地预算与基线

- 预算保存在 `localStorage`（键 `pba:v1`），支持默认预算；开始采集时预算快照随记录保存，
  事后修改预算不会改变历史记录的判定；
- 任意记录可“保存为基线”，选择基线后指标表展示当前值相对基线的差值与百分比，
  正数（劣化）红色、负数（改善）绿色，缺基线项显示“无基线”。

## 演示注入

采集进行中可通过“演示注入”面板手动生成长任务、布局偏移、交互和采集失败，
用于在 jsdom / 不支持部分 Performance API 的环境下验证超标、缺少采集与采集失败三种分区展示。

## 目录结构

```
src/
  lib/
    types.ts                 # 领域类型与指标元信息
    budget.ts                # 预算判定、状态汇总、基线差值
    baseline.ts              # 基线增删查
    collector.ts             # PerformanceObserver 采集与页面级聚合
    session.ts               # 开始 / 停止 / 恢复 / 刷盘，会话隔离
    storage.ts               # localStorage / sessionStorage 持久化
    app-state.svelte.ts      # Svelte 5 runes 全局状态
    format.ts / json.ts      # 展示格式化与安全深拷贝
    components/              # 侧边栏、指标表、失败面板、预算 / 基线面板等
    *.test.ts                # 21 个 Vitest 用例
  App.svelte / main.ts
```
