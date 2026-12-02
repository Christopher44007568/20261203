# Lit 多维虚拟矩阵（Lit + TypeScript）

一个基于 **Lit 3 + TypeScript + Vite** 的大型多维数据矩阵：默认
**100,000 行 × 40 列（约 400 万单元格）**，数据由确定性函数按 `(r, c)`
即时生成、不存储任何单元格；DOM 中始终只保留视口附近的数百个单元格。

## 功能

- **横向 + 纵向双向虚拟化**：纯数学窗口函数 `computeWindow(scroll, viewport, itemSize, total, overscan)`
  计算可见区间，单元格按 `index * itemSize` 精确整数定位，滚动到任意行列组合坐标与值严格对应。
- **冻结首行首列**：四象限布局——右下为唯一原生滚动容器（正文），顶部表头层与左侧首列层
  通过 `requestAnimationFrame` 同步 `transform`，左上角为全选入口；滚动条宽度运行时测量，
  保证冻结层与正文逐像素对齐。
- **区域选择**：鼠标拖拽框选（含拖拽到边缘自动滚动）、点击表头选整列、点击角格全选、
  方向键移动、`Shift + 方向键` 扩展、`Home/End/PageUp/PageDown/Ctrl+Home/Ctrl+End` 导航。
  选区在正文、冻结首列、表头三处同步高亮。
- **单元格详情面板**：显示 1-based 行列坐标与 0-based 索引、字段名/key/类型/单位、
  原始值、格式化值，以及该行的实体 / 月份 / 大区 / 产品线 / 渠道 / 负责人多维上下文，
  并给出选区规模与 TSV 预览。
- **规整 TSV 复制**：`Ctrl/Cmd+C`、工具栏或详情面板按钮均可复制；取值与渲染共用
  `model.getText(r,c)`，字段中的制表符 / 换行统一清洗为空格，保证每行字段数等于选区列数，
  粘贴到 Excel / Sheets 不错列。剪贴板 API 不可用时回退 `textarea + execCommand`。
- **坐标自检**：工具栏「坐标自检」对四角 + 固定种子的 46 个随机行列组合执行
  滚动 → 回读 DOM 文本 → 与数据模型逐格比对，结果直接展示在面板与状态栏。
- **规模切换**：行数 1 万 / 5 万 / 10 万 / 20 万，列数 24 / 40 / 64，切换后立即重建模型。
- **跳转定位**：输入 1-based 行号、列号（回车或点「跳转」），单元格居中滚动并选中、
  详情联动。

## 快速开始

```bash
npm install
npm run dev        # http://127.0.0.1:5217
npm run build      # tsc --noEmit + vite build，产物在 dist/
npm run preview    # http://127.0.0.1:5218
npm test           # Vitest 纯逻辑单测（虚拟化映射 / 选区 / TSV / 数据模型）
```

浏览器端到端校验（需要本机有 Chromium 与 playwright-core，已在 devDependency）：

```bash
npm run build
npm run test:e2e   # 自动启动 vite preview（端口 5219）并用缓存 Chromium 跑 11 项检查
# 也可对已运行的 dev server 执行：
E2E_BASE=http://127.0.0.1:5217/ npm run test:e2e
# 自定义浏览器路径：CHROME_PATH=/path/to/chrome npm run test:e2e
```

E2E 覆盖：46 个采样坐标的滚动-值一致性（100k×40 与 10k×24 两轮）、跳转与详情联动、
真实鼠标拖拽矩形、剪贴板 TSV 与 DOM 逐格比对、`Ctrl+C` 单格复制、规模切换、
虚拟化 DOM 节点数上限、零页面错误；截图与结果写入 `artifacts/e2e-grid.png`、
`artifacts/e2e-scale.png`、`artifacts/e2e-result.json`。

## 代码结构

```
src/
  main.ts                  # 入口，引入全局样式与 app-root
  styles.css               # 全局 reset / 高度链
  grid/
    types.ts               # 几何常量、坐标 / 矩形 / 模型类型
    dataset.ts             # 确定性多维数据模型（维度列 + 指标列，无存储）
    virtual.ts             # 虚拟化窗口 / 滚动对齐 / 夹取纯函数
    selection.ts           # 选区归一化 / 包含判定 / 枚举
    tsv.ts                 # TSV 生成、字段清洗、矩形校验、预览
    clipboard.ts           # 剪贴板复制与降级
    verify.ts              # 采样坐标与帧等待
    styles.ts              # matrix-grid 组件样式
  components/
    matrix-grid.ts         # <matrix-grid> 四象限虚拟化网格（渲染 / 指针 / 键盘 / 自检 API）
    app-root.ts            # <app-root> 工具栏、状态栏、详情面板
    app-styles.ts          # 应用外壳样式
test/                      # Vitest 单测（16 项）
scripts/e2e-check.mjs     # Playwright + 本机 Chromium 端到端校验
```

## 正确性要点

- 几何尺寸固定（行高 34、数据列宽 128、冻结列宽 184、表头高 46），坐标到像素是
  精确整数映射；单测对全部 100,000 行与全部 39 个滚动列逐一验证滚动后目标落在窗口与视口内，
  并对滚动偏移按步长扫描验证窗口必覆盖真实可见索引。
- 所有图层（正文、表头、冻结列）共用同一个 `scrollTop/scrollLeft` 状态与同一套窗口数学；
  冻结层 `transform` 与原生滚动位置在同一 rAF 周期同步。
- 复制文本、单元格渲染、详情面板全部调用同一个 `MatrixModel.getText(r,c)`，
  不存在第二套取值逻辑。
