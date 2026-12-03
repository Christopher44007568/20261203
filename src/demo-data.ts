import type { PaletteDocument, RecentRecord } from './model';

export interface DemoDocument extends PaletteDocument {
  accent: string;
  updatedAt: string;
  status: '草稿' | '评审中' | '已发布';
  readingTime: string;
  sections: readonly {
    heading: string;
    body: string;
  }[];
}

export const INITIAL_DOCUMENTS: readonly DemoDocument[] = [
  {
    id: 'product-brief',
    title: '产品简报：Atlas 编辑器',
    subtitle: '目标、体验原则与本季度优先级',
    body: 'atlas editor product brief navigation writing collaboration roadmap',
    aliases: ['brief', 'briefing', 'prd', '产品简报'],
    keywords: ['目标', '路线图', '优先级', 'product'],
    accent: '#d8ff67',
    updatedAt: '今天 09:42',
    status: '评审中',
    readingTime: '6 分钟',
    sections: [
      {
        heading: '这一切为了什么',
        body: 'Atlas 让团队在同一个安静的空间里思考、写作并做决定。编辑器不是功能的集合，而是一条从想法到共识的路径。',
      },
      {
        heading: '本季度优先级',
        body: '先缩短从空白页面到可评审文档的时间，再改善多人协作的上下文连续性，最后开放可扩展的工作流。',
      },
      {
        heading: '体验原则',
        body: '键盘优先、本地优先、不过度提示。任何操作都应该能在一次 Cmd+K 后被找到，并在执行前看见影响。',
      },
    ],
  },
  {
    id: 'api-draft',
    title: 'API 草案：文档同步',
    subtitle: '增量同步与冲突合并协议',
    body: 'sync api document conflict merge websocket offline revision',
    aliases: ['api', 'sync', '同步协议', '接口'],
    keywords: ['草案', '增量', '冲突', 'offline'],
    accent: '#6ee7f0',
    updatedAt: '昨天 18:20',
    status: '草稿',
    readingTime: '9 分钟',
    sections: [
      {
        heading: '同步模型',
        body: '客户端保存文档 revision，本地变更以有序操作批次提交。服务端返回合并后的快照与新的基线。',
      },
      {
        heading: '冲突策略',
        body: '文本冲突以段落为最小单位，由最后写入者进入建议模式。任何自动合并都可撤销。',
      },
    ],
  },
  {
    id: 'design-notes',
    title: '设计札记：安静的工作台',
    subtitle: '界面密度、对比度与阅读节奏',
    body: 'design notes typography contrast density calm workspace reading rhythm',
    aliases: ['design', 'notes', '设计札记', '设计'],
    keywords: ['排版', '对比度', '密度', '界面'],
    accent: '#ffb86b',
    updatedAt: '11 月 29 日',
    status: '已发布',
    readingTime: '5 分钟',
    sections: [
      {
        heading: '克制的界面',
        body: '减少常驻装饰，把颜色留给状态和动作。文字本身承担层次，边框只在需要建立关系时出现。',
      },
      {
        heading: '键盘路径',
        body: '命令面板是工作台的中枢。搜索、切换范围和确认执行构成一条完整且可预测的键盘路径。',
      },
    ],
  },
  {
    id: 'meeting-log',
    title: '会议记录：十一月复盘',
    subtitle: '决策、未决问题与下一位负责人',
    body: 'meeting notes retro november decisions owners follow up',
    aliases: ['meeting', 'retro', '会议', '复盘'],
    keywords: ['记录', '决策', '负责人', '复盘'],
    accent: '#c4b5fd',
    updatedAt: '11 月 27 日',
    status: '已发布',
    readingTime: '4 分钟',
    sections: [
      {
        heading: '已决定',
        body: '命令面板先服务本地内容，不依赖云端索引。最近记录只保存在本机。',
      },
      {
        heading: '待跟进',
        body: '为批量命令补充影响范围预览；评估是否需要把文档别名暴露给团队搜索。',
      },
    ],
  },
] as const;

export const INITIAL_RECENTS: readonly RecentRecord[] = [
  { itemId: 'document:product-brief', at: 7 },
  { itemId: 'command:toggle-sidebar', at: 6 },
  { itemId: 'document:api-draft', at: 5 },
  { itemId: 'command:toggle-sort', at: 4 },
] as const;
