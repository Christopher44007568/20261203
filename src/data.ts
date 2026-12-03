import type {
  DocumentRow,
  PageKind,
  PagePlan,
  PageProfile,
  PrintSettings,
} from "./types";

export const profiles: Record<PageKind, PageProfile> = {
  invoice: {
    kind: "invoice",
    label: "结算单",
    shortLabel: "Invoice",
    documentTitle: "Q3 办公设备采购结算",
    documentNumber: "INV-2026-0842",
    description: "采购明细、付款条款与审批记录",
    accent: "#c95b3f",
    actions: ["添加明细", "编辑账单", "发送账单"],
    hiddenControls: [
      { label: "添加明细", detail: "行级新增按钮" },
      { label: "编辑金额", detail: "可编辑金额字段" },
      { label: "发送账单", detail: "顶部主操作" },
    ],
    columns: ["商品说明", "SKU", "数量", "金额"],
  },
  inventory: {
    kind: "inventory",
    label: "资产清单",
    shortLabel: "Inventory",
    documentTitle: "设计部设备资产盘点",
    documentNumber: "AST-2026-031",
    description: "跨部门设备、使用人与盘点状态",
    accent: "#2f6b5f",
    actions: ["导入设备", "批量同步", "筛选"],
    hiddenControls: [
      { label: "导入设备", detail: "批量导入入口" },
      { label: "行操作菜单", detail: "编辑与归档操作" },
      { label: "筛选器", detail: "表格列筛选控件" },
    ],
    columns: ["设备名称", "资产编号", "使用人", "状态"],
  },
  report: {
    kind: "report",
    label: "分析报告",
    shortLabel: "Report",
    documentTitle: "年度空间使用分析",
    documentNumber: "RPT-2026-009",
    description: "空间效率、引用来源与批注摘要",
    accent: "#4457a6",
    actions: ["添加批注", "分享报告", "切换视图"],
    hiddenControls: [
      { label: "添加批注", detail: "浮动批注按钮" },
      { label: "分享报告", detail: "协作分享入口" },
      { label: "视图切换", detail: "图表交互控件" },
    ],
    columns: ["指标", "本期", "上期", "变化"],
  },
};

const invoiceRows: DocumentRow[] = [
  [
    "Herman Miller Aeron 人体工学椅 · 石墨黑 / 标准版 / 含可调腰托与加长气杆",
    "HM-AER-042",
    "4 把",
    "¥5,120",
  ],
  ["电动升降桌 160×80", "DSK-160-WA", "4 张", "¥6,880"],
  ["Studio Display 27″", "APL-SD-27", "2 台", "¥9,998"],
  ["会议桌 · 白蜡木 2.4m", "TBL-ASH-24", "1 张", "¥4,260"],
  [
    "人体工学脚踏 · 高度可调 / 防滑表面 / 办公桌下收纳款",
    "ERG-FT-08",
    "4 件",
    "¥1,196",
  ],
  ["磁吸桌面理线槽", "CBL-MG-60", "8 套", "¥632"],
  ["Halo 落地阅读灯", "LGT-HALO-01", "3 盏", "¥2,970"],
  ["吸音毛毡屏风", "ACU-FLT-18", "6 片", "¥2,388"],
  ["显示器支臂 · 双屏", "ARM-DL-02", "4 套", "¥1,560"],
  ["模块化文件柜", "CAB-MOD-04", "3 组", "¥3,450"],
  ["接待区单人沙发", "SOF-LOUNGE", "2 张", "¥3,960"],
  ["无线键鼠套装", "KEY-MX-02", "6 套", "¥3,534"],
  ["USB-C 扩展坞", "DCK-12IN1", "4 个", "¥2,396"],
  ["桌面收纳托盘", "TRY-WAL-01", "8 个", "¥796"],
  ["隔音电话亭", "POD-SOLO-1", "1 间", "¥12,800"],
  ["可移动白板", "BRD-MOB-12", "2 块", "¥2,180"],
  ["地毯 · 再生羊毛", "RUG-WOL-24", "2 张", "¥4,580"],
  ["智能门禁读卡器", "ACC-RD-03", "2 台", "¥1,780"],
].map(([title, secondary, tertiary, value], index) => ({
  id: `invoice-${index + 1}`,
  title,
  secondary,
  tertiary,
  value,
  clipped: index === 0 || index === 4,
}));

const inventoryRows: DocumentRow[] = [
  [
    "MacBook Pro 14″ M4 · 24GB / 1TB / 深空黑（设计部专用）",
    "AST-MBP-0142",
    "林知夏 · 品牌部",
    "在用",
  ],
  ["MacBook Air 13″ M3", "AST-MBA-0328", "周屿 · 产品部", "在用"],
  ["Studio Display 27″", "AST-SD-0091", "陈默 · 设计部", "待盘点"],
  ["Herman Miller Aeron", "AST-HM-0210", "沈禾 · 设计部", "在用"],
  ["iPad Pro 11″", "AST-IPD-0452", "王可 · 市场部", "维修中"],
  ["Wacom Cintiq 16", "AST-WC-0118", "陈默 · 设计部", "在用"],
  ["Dell U2723QE", "AST-DL-0781", "孙言 · 研发部", "闲置"],
  [
    "Mac Studio M2 Ultra · 64GB / 2TB（视频剪辑工作站）",
    "AST-MS-0027",
    "何川 · 视频组",
    "在用",
  ],
  ["Sonos Era 100", "AST-SN-0134", "公共 · 会议室 A", "在用"],
  ["Logitech Rally Bar", "AST-LG-0066", "公共 · 会议室 B", "待盘点"],
  ["Herman Miller Sayl", "AST-HM-0544", "唐棠 · 财务部", "在用"],
  ["LG UltraFine 32″", "AST-LG-0720", "王可 · 市场部", "在用"],
  ["CalDigit TS4 扩展坞", "AST-CD-0177", "林知夏 · 品牌部", "在用"],
  ["Keychron Q1 Pro", "AST-KC-0288", "孙言 · 研发部", "在用"],
  ["MX Master 3S", "AST-LG-0571", "何川 · 视频组", "在用"],
  ["Elgato Stream Deck", "AST-EG-0032", "何川 · 视频组", "维修中"],
  ["Shure MV7 麦克风", "AST-SH-0090", "公共 · 播客间", "在用"],
  ["Aputure 120D 补光灯", "AST-AP-0048", "公共 · 摄影棚", "在用"],
  ["Rode Wireless Pro", "AST-RD-0022", "公共 · 摄影棚", "待盘点"],
  ["Peak Design 旅行脚架", "AST-PD-0055", "公共 · 摄影棚", "在用"],
  ["MacBook Pro 16″ M3", "AST-MBP-0180", "周屿 · 产品部", "在用"],
  ["Dell U3423WE 曲面屏", "AST-DL-0614", "沈禾 · 设计部", "在用"],
  ["AirPods Max", "AST-AP-0416", "唐棠 · 财务部", "在用"],
  ["Kindle Scribe", "AST-KD-0019", "林知夏 · 品牌部", "闲置"],
  ["DJI Mic 2", "AST-DJ-0011", "公共 · 视频组", "在用"],
  ["Herman Miller Mirra 2", "AST-HM-0223", "孙言 · 研发部", "在用"],
  ["Sony A7M4 套机", "AST-SN-0007", "公共 · 摄影棚", "维修中"],
  ["Apple TV 4K", "AST-AP-0250", "公共 · 会议室 A", "在用"],
  ["Innocn 27M2V 显示器", "AST-IN-0041", "何川 · 视频组", "待盘点"],
  ["Anker 737 移动电源", "AST-AN-0088", "公共 · 差旅柜", "在用"],
].map(([title, secondary, tertiary, value], index) => ({
  id: `inventory-${index + 1}`,
  title,
  secondary,
  tertiary,
  value,
  tone:
    value === "在用" ? "success" : value === "待盘点" ? "warning" : "neutral",
  clipped: index === 0 || index === 7 || index === 11,
}));

export const rowsByKind: Record<PageKind, DocumentRow[]> = {
  invoice: invoiceRows,
  inventory: inventoryRows,
  report: [],
};

const densityCapacity = {
  compact: 15,
  comfortable: 12,
  spacious: 9,
};

function rowsPerPage(kind: PageKind, settings: PrintSettings) {
  const base = densityCapacity[settings.density];
  if (kind === "inventory") return base + 1;
  return base;
}

export function createPagePlans(
  kind: PageKind,
  settings: PrintSettings,
): PagePlan[] {
  if (kind === "report") {
    return [
      {
        index: 0,
        rows: [],
        continuation: false,
        totalPages: 1,
      },
    ];
  }

  const rows = rowsByKind[kind];
  const capacity = rowsPerPage(kind, settings);
  const pageCount = Math.ceil(rows.length / capacity);
  const balancedCapacity = Math.ceil(rows.length / pageCount);
  const pages: DocumentRow[][] = [];

  for (let index = 0; index < rows.length; index += balancedCapacity) {
    pages.push(rows.slice(index, index + balancedCapacity));
  }

  return pages.map((pageRows, index) => ({
    index,
    rows: pageRows,
    continuation: index > 0,
    totalPages: pages.length,
  }));
}

export const reportMetrics = [
  { label: "工位使用率", value: "82.4%", previous: "76.1%", delta: "+6.3%" },
  { label: "会议空间周转", value: "4.8×", previous: "4.1×", delta: "+0.7×" },
  { label: "闲置面积", value: "126㎡", previous: "184㎡", delta: "−31.5%" },
  { label: "平均停留时长", value: "7.2h", previous: "8.0h", delta: "−0.8h" },
];
