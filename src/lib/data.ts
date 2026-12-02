import type { ColumnDef, CustomerRow, TableView, ViewConfig, ViewVersion } from './types';

export const columns: ColumnDef[] = [
  { id: 'account', label: '客户账户', kind: 'text', width: 210 },
  { id: 'company', label: '公司', kind: 'text', width: 145 },
  { id: 'segment', label: '客群', kind: 'status', width: 86 },
  { id: 'status', label: '状态', kind: 'status', width: 88 },
  { id: 'plan', label: '订阅方案', kind: 'text', width: 98 },
  { id: 'mrr', label: '月度收入', kind: 'money', width: 108, align: 'right' },
  { id: 'owner', label: '负责人', kind: 'person', width: 112 },
  { id: 'renewal', label: '续约日期', kind: 'date', width: 104 },
  { id: 'region', label: '地区', kind: 'text', width: 76 },
];

export const deletedColumns: ColumnDef[] = [
  { id: 'campaign', label: '活动来源', kind: 'text', width: 120 },
];

export const rows: CustomerRow[] = [
  {
    id: 'AC-1048',
    account: '陈皓',
    email: 'chenhao@xingye.ai',
    company: '星野智能',
    segment: '企业',
    status: '活跃',
    plan: 'Scale',
    mrr: 26800,
    owner: '林夏',
    renewal: '2027-03-18',
    region: '华东',
  },
  {
    id: 'AC-1042',
    account: '周予安',
    email: 'yuan@mori.design',
    company: '森屿设计',
    segment: '成长',
    status: '活跃',
    plan: 'Growth',
    mrr: 12400,
    owner: '顾言',
    renewal: '2027-01-09',
    region: '华南',
  },
  {
    id: 'AC-1037',
    account: '苏晴',
    email: 'qing.su@northstar.cn',
    company: '北辰数据',
    segment: '企业',
    status: '活跃',
    plan: 'Scale',
    mrr: 35200,
    owner: '林夏',
    renewal: '2027-05-24',
    region: '华北',
  },
  {
    id: 'AC-1031',
    account: '许知远',
    email: 'zhiyuan@loom.run',
    company: '织云网络',
    segment: '成长',
    status: '试用中',
    plan: 'Growth',
    mrr: 8600,
    owner: '沈一',
    renewal: '2027-02-12',
    region: '华东',
  },
  {
    id: 'AC-1026',
    account: '贺宁',
    email: 'ning.he@palette.co',
    company: '调色盘科技',
    segment: '初创',
    status: '活跃',
    plan: 'Starter',
    mrr: 3200,
    owner: '顾言',
    renewal: '2027-01-28',
    region: '西南',
  },
  {
    id: 'AC-1020',
    account: '陆可',
    email: 'kelly.lu@arcade.studio',
    company: '街机工作室',
    segment: '初创',
    status: '流失风险',
    plan: 'Starter',
    mrr: 2100,
    owner: '沈一',
    renewal: '2026-12-21',
    region: '华南',
  },
  {
    id: 'AC-1014',
    account: '唐棠',
    email: 'tang@moonriver.cloud',
    company: '月河云',
    segment: '成长',
    status: '活跃',
    plan: 'Growth',
    mrr: 16800,
    owner: '林夏',
    renewal: '2027-04-06',
    region: '华中',
  },
  {
    id: 'AC-1009',
    account: '程墨',
    email: 'mo.cheng@fieldnotes.cn',
    company: '田野笔记',
    segment: '成长',
    status: '已暂停',
    plan: 'Growth',
    mrr: 7200,
    owner: '顾言',
    renewal: '2027-02-02',
    region: '华北',
  },
  {
    id: 'AC-1003',
    account: '黎川',
    email: 'chuan.li@orbital.systems',
    company: '轨道系统',
    segment: '企业',
    status: '活跃',
    plan: 'Enterprise',
    mrr: 48600,
    owner: '沈一',
    renewal: '2027-06-30',
    region: '华东',
  },
  {
    id: 'AC-0996',
    account: '叶澄',
    email: 'cheng@paperplane.app',
    company: '纸飞机',
    segment: '初创',
    status: '活跃',
    plan: 'Starter',
    mrr: 1800,
    owner: '林夏',
    renewal: '2026-12-29',
    region: '华南',
  },
  {
    id: 'AC-0988',
    account: '方屿',
    email: 'yu.fang@atlas.team',
    company: '图谱协作',
    segment: '企业',
    status: '试用中',
    plan: 'Scale',
    mrr: 0,
    owner: '顾言',
    renewal: '2027-01-16',
    region: '华北',
  },
  {
    id: 'AC-0979',
    account: '温岚',
    email: 'lan.wen@softland.io',
    company: '软着陆',
    segment: '成长',
    status: '流失风险',
    plan: 'Growth',
    mrr: 5400,
    owner: '沈一',
    renewal: '2026-12-18',
    region: '西南',
  },
  {
    id: 'AC-0971',
    account: '江野',
    email: 'ye.jiang@relay.ai',
    company: '接力智能',
    segment: '企业',
    status: '已流失',
    plan: 'Scale',
    mrr: 0,
    owner: '林夏',
    renewal: '2026-11-08',
    region: '华东',
  },
  {
    id: 'AC-0962',
    account: '白露',
    email: 'lu.bai@vivid.garden',
    company: '生动花园',
    segment: '初创',
    status: '活跃',
    plan: 'Starter',
    mrr: 2600,
    owner: '顾言',
    renewal: '2027-03-03',
    region: '华中',
  },
];

const currentColumnOrder = columns.map((column) => column.id);
const now = Date.now();

function isoOffset(days: number): string {
  return new Date(now - days * 86_400_000).toISOString();
}

export const defaultConfig: ViewConfig = {
  sort: null,
  filters: [],
  columnOrder: [...currentColumnOrder],
  density: 'comfortable',
};

function versionsFor(config: ViewConfig, version: number, note = '更新视图配置'): ViewVersion[] {
  return [2, 1, 0].map((offset) => ({
    version: version - offset,
    savedAt: isoOffset((offset + 1) * 2),
    config: JSON.parse(JSON.stringify(config)) as ViewConfig,
    note: offset === 0 ? note : '自动版本快照',
  }));
}

export function createSeedViews(): TableView[] {
  const overview: ViewConfig = {
    sort: { columnId: 'mrr', direction: 'desc' },
    filters: [{ id: 'seed-filter-1', columnId: 'status', operator: 'equals', value: '活跃' }],
    columnOrder: [...currentColumnOrder],
    density: 'comfortable',
  };

  const risk: ViewConfig = {
    sort: { columnId: 'renewal', direction: 'asc' },
    filters: [
      { id: 'seed-filter-2', columnId: 'status', operator: 'not_equals', value: '已流失' },
      { id: 'seed-filter-3', columnId: 'renewal', operator: 'lte', value: '2027-01-31' },
    ],
    columnOrder: ['account', 'company', 'status', 'plan', 'mrr', 'owner', 'renewal'],
    density: 'compact',
  };

  const team: ViewConfig = {
    sort: { columnId: 'owner', direction: 'asc' },
    filters: [{ id: 'seed-filter-4', columnId: 'segment', operator: 'equals', value: '企业' }],
    columnOrder: ['account', 'company', 'owner', 'segment', 'status', 'mrr', 'renewal', 'region'],
    density: 'spacious',
  };

  const campaign: ViewConfig = {
    sort: { columnId: 'campaign', direction: 'desc' },
    filters: [{ id: 'seed-filter-5', columnId: 'campaign', operator: 'contains', value: 'Q4' }],
    columnOrder: ['account', 'company', 'campaign', 'status', 'plan', 'mrr', 'renewal'],
    density: 'comfortable',
  };

  return [
    {
      id: 'view-overview',
      name: '客户营收总览',
      description: '按月度收入排序的活跃客户',
      config: overview,
      defaultConfig: { ...defaultConfig, columnOrder: [...currentColumnOrder] },
      version: 7,
      updatedAt: isoOffset(0.08),
      versions: versionsFor(overview, 7, '调整排序与活跃筛选'),
    },
    {
      id: 'view-renewal',
      name: '续约风险',
      description: '未来 60 天需要跟进的账户',
      config: risk,
      defaultConfig: { ...defaultConfig, columnOrder: [...currentColumnOrder] },
      version: 4,
      updatedAt: isoOffset(1.2),
      versions: versionsFor(risk, 4, '新增续约日期条件'),
    },
    {
      id: 'view-team',
      name: '团队客户池',
      description: '按负责人查看企业客户',
      config: team,
      defaultConfig: { ...defaultConfig, columnOrder: [...currentColumnOrder] },
      version: 3,
      updatedAt: isoOffset(3.4),
      versions: versionsFor(team, 3, '切换为宽松密度'),
    },
    {
      id: 'view-campaign',
      name: '活动转化复盘',
      description: 'Q4 活动带来的客户转化',
      config: campaign,
      defaultConfig: { ...defaultConfig, columnOrder: [...currentColumnOrder] },
      version: 2,
      updatedAt: isoOffset(5.1),
      versions: versionsFor(campaign, 2, '活动来源字段迁移前快照'),
    },
  ];
}
