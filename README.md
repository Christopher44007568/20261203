# 字段映射矩阵 · Field Mapping Matrix（React + TypeScript）

大型数据仓库字段映射工作台：左侧 56 个业务来源字段、右侧 59 个数仓目标字段，
左右两组均可纵向滚动；通过拖拽锚点（或单击连线模式）在两组字段间建立贝塞尔连线。
一个目标字段允许多个来源汇聚，并对每对字段做类型转换冲突判定与提示；
横向滚动画布后连线锚点保持像素级准确；切换筛选时被隐藏的映射全部保留并持续统计。

## 核心需求对照

- **左右字段可滚动 + 拖拽建映射**：两个面板各自独立纵向滚动（56/59 行真实数据），
  来源行右侧圆点为拖拽手柄，自定义 Pointer 拖拽带实时橡皮筋连线、目标行高亮、
  拖到面板/画布边缘自动滚动；也支持「单击来源锚点 → 单击目标锚点」的键盘/点击连线模式（Esc 取消）。
- **一个目标多来源 + 转换冲突提示**：同一目标可接收任意多个来源（目标行显示 `N 源` 徽章，
  抽屉中可设置 `取首个非空 / 第一个 / 最后一个 / 拼接` 合并策略）。
  内置 9 种字段类型的兼容矩阵：同型直连、安全宽化（整数→小数、日期→日期时间等）为 `ok`；
  文本↔数值、日期↔文本、JSON↔文本、枚举映射等为 `warn`；JSON→标量、布尔→日期为 `error`。
  冲突同时通过拖拽后 Toast、路径配色 + 中点 `!` 标记、行内警告角标、顶部统计、
  映射清单冲突页签五级提示；在抽屉中选择适用的转换规则（如 `toNumber`、`dateFormat`、
  `jsonStringify`）即可解除冲突。
- **横向滚动后锚点准确**：连线层是覆盖整个宽画布的 SVG，所有端点坐标在每次测量时
  以 `svg.getBoundingClientRect()` 为原点、由锚点 `getBoundingClientRect()` 换算到
  SVG 用户坐标系；`window` 捕获阶段 `scroll` 监听（覆盖外层横向滚动与两个面板纵向滚动）、
  `resize`、`ResizeObserver`、映射/筛选变化均经 `requestAnimationFrame` 节流重测。
  E2E 实测：横向滚到最右（1440 视口滚动 280px / 1280 视口滚动 440px）、
  两侧面板纵向滚动后，全部 58→61 条路径端点与锚点中心误差为 0px。
- **筛选切换保留映射并可统计**：筛选（关键字、两侧分类、仅已映射、仅冲突）只派生
  可见字段集合，从不删除映射。顶部统计常驻 `映射总数 / 转换冲突 / 多源目标 / 筛选外保留 / 当前可见`；
  映射清单列出全部映射，每条带 `当前可见 / 筛选外·已保留` 标记、转换编辑、定位（自动清筛选并滚动闪烁）与删除。
  单测覆盖「来源分类筛选后 48 条映射隐藏但总数/冲突统计不变」等场景。

## 技术栈

- React 18 + TypeScript（strict、`noUnusedLocals`）+ Vite 5
- Vitest 2 纯逻辑单元测试（16 个用例）
- Playwright + 本机 Chromium 的真实浏览器 E2E（32 项检查，1440×900 全量；1280×720 双视口复验）
- 零第三方 UI / 拖拽 / 连线库，连线与拖拽均为自研（SVG + Pointer Events）

## 快速开始

```bash
npm install        # 如直连 npmjs 受阻，仓库 .npmrc 已配置 npmmirror 镜像
npm run dev        # 开发服务器 http://127.0.0.1:5173（端口被占用会自动顺延）
npm run build      # tsc --noEmit + vite build
npm run test       # Vitest 单元测试
npm run build && npm run e2e   # E2E 脚本自动启动 vite preview(4199) 并运行 Playwright 自检
```

E2E 浏览器默认使用 `/home/hj/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome`，
可用 `CHROME_PATH` 覆盖；`E2E_PORT`、`E2E_VIEWPORT=1280x720`、`E2E_BASE` 可调整。
运行产物：`artifacts/e2e-result.json`、`artifacts/e2e-matrix.png`、
`artifacts/e2e-drawer-conflict.png` 及 1280 视口的 `e2e-result-1280.json` / 截图。

## 目录结构

```
src/
  mapping/
    types.ts        # 字段 / 映射 / 冲突评估 / 筛选 / Toast 类型
    engine.ts       # 类型兼容矩阵、冲突评估、统计、筛选派生（纯函数）
    dataset.ts      # 56 来源 + 59 目标确定性数据与 58 条预置映射（含 3 冲突 + 1 多源）
    store.ts        # useReducer 映射状态（创建/删除/转换/合并/选中/重置）
    anchors.ts      # 锚点注册表与 key 约定
    engine.test.ts  # 16 个单元测试
  components/
    FilterBar.tsx       # 关键字 + 两侧分类 + 已映射/冲突开关
    FieldPanel.tsx      # 可滚动字段面板（计数 / 空态 / 底部提示）
    FieldRow.tsx        # 字段行、类型徽章、锚点、冲突与多源标记
    LinkLayer.tsx       # SVG 贝塞尔连线、几何测量、冲突标记、拖拽预览
    MappingDrawer.tsx  # 全量映射清单、冲突页签、转换/合并编辑、定位/删除
    ToastStack.tsx      # 操作反馈
  MappingBoard.tsx      # 画布布局 + 指针拖拽编排 + 边缘自动滚动 + 定位闪烁
  App.tsx               # 状态组装、统计、Toast、抽屉联动
  styles.css            # 全部样式（设计令牌 / 布局 / 组件 / 动效 / 响应式）
scripts/e2e-check.mjs  # Playwright 端到端自检
```

## 预置场景

- 58 条预置映射覆盖订单 / 用户 / 商品 / 支付 / 物流 / 营销六域到六张数仓表的常规映射。
- 3 处示例冲突：`create_time(datetime) → order_create_date(date)`（截断）、
  `age(string) → user_age(integer)`（文本转数值）、`tags(json) → tag_text(text)`（JSON 序列化）。
- 1 处多源汇聚：`order_amount` 与 `pay_amount` → `order_amt`（默认 `coalesce`）。
- E2E 会额外演示：拖拽新增普通映射、把文本年龄拖到整数会员等级制造冲突与第二个多源目标、
  点击连线模式、在抽屉中用 `toNumber` 解除冲突、切换合并策略。

## 验证结果

- `npm run typecheck` / `npm run build`：通过（strict TS，零错误）。
- `npm run test`：16/16 通过（冲突矩阵、统计、筛选保留、reducer）。
- `npm run e2e`：32/32 通过（含拖拽建链、冲突提示、筛选保留统计、滚动锚点精度、
  点击连线、转换解除、多源策略、抽屉定位）；1280×720 视口下 31 项同样全绿，
  连线锚点对齐误差均为 0px，控制台与网络无 4xx/5xx。
