# 20261203

Repository initialized for 20261203.

# 前端错误采集与审阅抽屉（error-inspector）

基于 **Web Components + TypeScript** 的零框架依赖错误采集组件，聚合脚本异常、资源加载失败与未处理
Promise，提供非模态审阅抽屉，支持按页面、时间、类型与关键字筛选。重复错误按指纹规则合并，
累计次数完整保留；清理错误只操作组件自身的存储键，不会清空用户业务草稿。

## 快速开始

```bash
npm install
npm run dev      # 本地 Demo（含业务草稿表单与各类错误触发按钮）
npm test         # 36 个单测 / 集成测试（Vitest + jsdom）
npm run build    # 类型检查 + 产物构建，输出 dist/error-inspector.js
```

> 若环境里配置了不可用的本地代理（如 `127.0.0.1:7897`），安装时需绕过代理：
> `env -u HTTP_PROXY -u HTTPS_PROXY -u ALL_PROXY -u http_proxy -u https_proxy -u all_proxy npm install`

业务页面只需一行标签：

```html
<script type="module" src="/dist/error-inspector.js"></script>
<error-inspector></error-inspector>
```

也可编程式使用：

```ts
import { ErrorCollector } from 'error-inspector';

const collector = new ErrorCollector({
  maxGroups: 200,
  maxSamples: 5,
  mergeRules: [{
    id: 'api-timeout',
    name: '接口超时归并',
    test: (record) => record.message.includes('接口超时'),
    fingerprint: (record) => `api-timeout|${record.type}`
  }]
});

// try/catch 或框架错误边界手动上报
collector.report('script', '保存失败', { filename: '/api/draft.ts' });
```

## 能力对照

| 需求 | 实现 |
| --- | --- |
| 脚本异常采集 | `window` 的 `error` 事件（`ErrorCollector`） |
| 资源加载失败 | 捕获阶段 `error` 事件，识别 `img/script/link` 等标签与资源 URL |
| 未处理 Promise | `unhandledrejection` 事件，非 `Error` 原因也会被序列化描述 |
| 按页面筛选 | 每条记录写入 `location.pathname`，分组保留全部出现页面 |
| 按时间筛选 | 全部 / 15 分钟 / 1 小时 / 24 小时 / 7 天预设区间 |
| 按类型筛选 | 脚本异常 / 资源加载失败 / 未处理 Promise，另附关键字搜索 |
| 重复错误合并不丢次数 | 指纹分组合并，`count` 累计全部发生次数，另保留最近 N 条原始样本 |
| 自定义合并规则 | `MergeRule` 按序匹配，未命中回退内置默认指纹（忽略行列号与查询串） |
| 抽屉不阻塞主页面 | 非模态：无遮罩、`:host{pointer-events:none}`、`aria-modal="false"`，仅面板接管事件 |
| 清理不影响业务草稿 | 只读写独立存储键 `error-inspector:records`，Demo 草稿使用独立键 `demo:business-draft` |
| 刷新后保留 | `localStorage` 持久化（可注入自定义 `storage` 或传 `null` 关闭），损坏数据安全降级 |

## 架构

```
src/
├── core/
│   ├── types.ts        # ErrorRecord / ErrorGroup / MergeRule / ErrorFilters 等类型
│   ├── fingerprint.ts  # 默认指纹与自定义规则解析（忽略行列号、URL 查询串差异）
│   ├── emitter.ts      # 类型安全事件总线（add / clear / read）
│   ├── store.ts        # 分组、计数、筛选、淘汰、持久化、未读统计
│   └── collector.ts    # 全局监听注册/注销与手动上报入口
├── components/
│   ├── error-inspector.ts  # 门面元素 <error-inspector>，串联采集器与抽屉
│   ├── error-launcher.ts   # <error-launcher> 触发按钮 + 未读角标
│   ├── error-drawer.ts     # <error-drawer> 审阅抽屉（筛选、分组、样本、清理）
│   ├── drawer.css / launcher.css / format.ts
├── demo/               # Vite Demo：业务草稿表单 + 错误触发
└── index.ts            # 公共 API，引入即自动注册自定义元素
test/                   # Vitest：store / fingerprint / collector / 组件 / 端到端集成
```

### 合并与计数模型

- 每条原始错误先计算指纹再入库：同指纹进入同一 `ErrorGroup`，`count += 1` 永不丢失。
- 默认指纹 = 类型 + 消息 + 资源标签/URL + 文件位置 + 堆栈前 5 帧，并剔除行列号与 `?query#hash`，
  因此同一处代码反复报错会稳定合并；跨页面的同错误也合并，`pages` 记录所有出现页面。
- 分组保留最近 `maxSamples`（默认 5）条原始样本供展开审阅，超出 `maxGroups`（默认 200）按入库
  序号淘汰最旧分组。
- 未读按分组维度统计：抽屉打开执行 `markRead()`，该分组再次发生时整组累计次数重新进入未读角标。

### 非模态交互

- 抽屉容器 `pointer-events: none`，只有滑出的面板 `pointer-events: auto`；背景遮罩始终 `hidden`
  且透明，不拦截任何点击。
- 抽屉打开期间主页面表单、按钮、滚动均可正常操作；ESC 或关闭按钮只收起抽屉。
- 渲染经 `requestAnimationFrame` 合帧，错误风暴下一帧只重绘一次，避免高频报错卡顿页面。

### 数据隔离

- 错误数据仅写入 `error-inspector:records`（可通过 `storageKey` 改名）。
- 清理全部 / 清理单组都只删除该键内的数据，不触碰任何其他 `localStorage` 键；
  `test/store.test.ts` 与 `test/integration.test.ts` 对该保证有专门断言。

## 公共 API 摘要

- `new ErrorCollector(options?)`：`start()/stop()/report()/store`，默认自动开始采集。
- `ErrorStore`：`add / clear(fingerprint?) / getFiltered(filters) / getPages /
  getTotalCount / getUnreadCount / markRead / on(event, handler)`。
- 自定义元素：`<error-inspector>`（门面）、`<error-drawer>`（抽屉）、`<error-launcher>`（按钮）。
- 支持的 `data-*` 配置：`data-max-groups`、`data-max-samples`、`data-storage-key`；
  函数型合并规则通过 `element.setMergeRules([...])` 在连接前注入。
