import type { DemoEntry, FlagDef } from '../types';

export const APP_NAME = 'Nebula 开关台';
export const STORAGE_KEY = 'nebula-local-flag-panel:v1';
export const CONFIG_APP_ID = 'nebula-local-flag-panel';

/**
 * 开关目录（内置定义）。
 * 依赖关系构成有向无环图；fallbackKey 指向回退开关。
 */
export const FLAG_CATALOG: FlagDef[] = [
  {
    key: 'platform_root',
    name: '平台基础开关',
    description: '整个工作台的本地总底座。关闭后所有基于平台能力的功能都会被依赖链锁定。',
    category: '基础能力',
    defaultValue: true,
    dependsOn: [],
    risk: 'high',
  },
  {
    key: 'engine_core',
    name: '智能引擎核心',
    description: 'AI 与智能分析共用的本地推理引擎，依赖平台基础能力。',
    category: '智能能力',
    defaultValue: true,
    dependsOn: ['platform_root'],
    risk: 'high',
  },
  {
    key: 'ai_chat',
    name: 'AI 对话助手',
    description: '新一代对话入口。引擎不可用时自动回退到「经典对话」开关对应的通道。',
    category: '智能能力',
    defaultValue: true,
    dependsOn: ['engine_core'],
    fallbackKey: 'legacy_chat',
    entryId: 'entry-ai-chat',
    risk: 'medium',
  },
  {
    key: 'legacy_chat',
    name: '经典对话（回退通道）',
    description: '不依赖智能引擎的经典对话面板，作为 AI 对话助手的回退开关。',
    category: '智能能力',
    defaultValue: true,
    dependsOn: [],
    entryId: 'entry-classic-chat',
    risk: 'low',
  },
  {
    key: 'dashboard_base',
    name: '看板数据底座',
    description: '看板与报表共用的数据读取模块。关闭后新版看板、预警与导出均被锁定。',
    category: '数据服务',
    defaultValue: true,
    dependsOn: ['platform_root'],
    risk: 'high',
  },
  {
    key: 'dashboard_v2',
    name: '新版数据看板',
    description: '全新可视化看板（默认关闭，可在本地开启体验）。数据底座不可用时回退到经典看板。',
    category: '数据服务',
    defaultValue: false,
    dependsOn: ['dashboard_base'],
    fallbackKey: 'dashboard_classic',
    entryId: 'entry-dashboard-v2',
    risk: 'medium',
  },
  {
    key: 'dashboard_classic',
    name: '经典看板（回退通道）',
    description: '稳定的旧版看板，作为新版数据看板的回退开关。',
    category: '数据服务',
    defaultValue: true,
    dependsOn: [],
    entryId: 'entry-dashboard-classic',
    risk: 'low',
  },
  {
    key: 'smart_alert',
    name: '智能预警中心',
    description: '基于看板数据与智能引擎的异常预警，同时依赖两个上游模块。',
    category: '智能能力',
    defaultValue: true,
    dependsOn: ['dashboard_base', 'engine_core'],
    entryId: 'entry-smart-alert',
    risk: 'medium',
  },
  {
    key: 'pdf_export',
    name: 'PDF 报告导出',
    description: '将看板报告导出为 PDF，依赖看板数据底座。',
    category: '效率工具',
    defaultValue: true,
    dependsOn: ['dashboard_base'],
    entryId: 'entry-pdf-export',
    risk: 'low',
  },
  {
    key: 'experimental_lab',
    name: '实验功能实验室',
    description: '前沿实验性功能集合，默认关闭；开启后仍需平台基础开关可用。',
    category: '实验区',
    defaultValue: false,
    dependsOn: ['platform_root'],
    entryId: 'entry-lab',
    risk: 'high',
  },
];

export const FLAG_MAP: Map<string, FlagDef> = new Map(FLAG_CATALOG.map((flag) => [flag.key, flag]));

export const DEMO_ENTRIES: DemoEntry[] = [
  {
    id: 'entry-ai-chat',
    title: 'AI 对话助手',
    description: '面向日常问答与分析的新一代对话入口。',
    icon: 'chat',
    flagKey: 'ai_chat',
    badge: '智能',
  },
  {
    id: 'entry-dashboard-v2',
    title: '新版数据看板',
    description: '拖拽式可视化与实时指标，默认未开启。',
    icon: 'chart',
    flagKey: 'dashboard_v2',
    badge: 'Beta',
  },
  {
    id: 'entry-smart-alert',
    title: '智能预警中心',
    description: '异常指标自动识别与通知。',
    icon: 'bell',
    flagKey: 'smart_alert',
  },
  {
    id: 'entry-pdf-export',
    title: 'PDF 报告导出',
    description: '一键导出当前看板的 PDF 报告。',
    icon: 'file-text',
    flagKey: 'pdf_export',
  },
  {
    id: 'entry-classic-chat',
    title: '经典对话面板',
    description: '轻量稳定的旧版对话通道，也是 AI 助手的回退入口。',
    icon: 'archive',
    flagKey: 'legacy_chat',
  },
  {
    id: 'entry-dashboard-classic',
    title: '经典看板',
    description: '兼容旧习惯的稳定版数据看板。',
    icon: 'trend',
    flagKey: 'dashboard_classic',
  },
  {
    id: 'entry-lab',
    title: '实验功能实验室',
    description: '预览中的实验能力，可能不稳定。',
    icon: 'flask',
    flagKey: 'experimental_lab',
    badge: '实验',
  },
];
