import type { TagNode } from '../lib/tagTree';

export const tagTree: TagNode[] = [
  {
    id: 'frontend',
    label: '前端技术',
    description: '页面框架、语言、样式与构建链路',
    children: [
      {
        id: 'vue3',
        label: 'Vue 3',
        description: '组合式 API、响应式与单文件组件',
      },
      {
        id: 'typescript',
        label: 'TypeScript',
        description: '类型系统与严格工程配置',
        children: [
          { id: 'ts-types', label: '类型系统', description: '泛型、条件类型与类型守卫' },
          { id: 'ts-config', label: 'tsconfig', description: 'strict、paths 与模块解析' },
        ],
      },
      {
        id: 'css',
        label: 'CSS 与样式',
        description: '布局、动画和原子化样式',
        children: [
          { id: 'tailwind', label: 'Tailwind CSS', description: '原子化 CSS 工作流' },
          { id: 'css-layout', label: '布局与动画', description: 'Grid、Flexbox 与过渡动画' },
        ],
      },
      {
        id: 'tooling',
        label: '构建工具',
        description: '开发服务器、打包与代码检查',
        children: [
          { id: 'vite', label: 'Vite', description: '原生 ESM 与快速 HMR' },
          { id: 'eslint', label: 'ESLint', description: '可配置的静态代码检查' },
        ],
      },
      {
        id: 'legacy-jquery',
        label: 'jQuery 旧版',
        description: '已停止推荐，默认禁止选择',
        defaultForbidden: true,
      },
    ],
  },
  {
    id: 'backend',
    label: '后端服务',
    description: '运行时、框架与数据存储',
    children: [
      {
        id: 'nodejs',
        label: 'Node.js',
        children: [{ id: 'nestjs', label: 'NestJS', description: '模块化服务端框架' }],
      },
      {
        id: 'database',
        label: '数据库',
        children: [
          { id: 'postgresql', label: 'PostgreSQL', description: '关系型主数据库' },
          { id: 'redis', label: 'Redis', description: '缓存与消息中间件' },
        ],
      },
    ],
  },
  {
    id: 'ai',
    label: '数据与智能',
    description: '数据分析、模型应用和实验分支',
    children: [
      {
        id: 'data-analysis',
        label: '数据分析',
        children: [{ id: 'pandas', label: 'Pandas', description: '表格数据处理' }],
      },
      {
        id: 'llm',
        label: '大模型应用',
        children: [
          { id: 'prompt', label: 'Prompt 工程', description: '提示词与评测' },
          { id: 'rag', label: 'RAG 检索增强', description: '向量检索与上下文组装' },
        ],
      },
      {
        id: 'experimental',
        label: '实验性标签',
        description: '默认例外分支，祖先批量操作不会覆盖它',
        defaultException: true,
        children: [
          { id: 'vector', label: '向量数据库', description: 'Embedding 与相似度检索' },
          { id: 'agent', label: '智能体编排', description: '工具调用与任务规划' },
        ],
      },
    ],
  },
];

export const KEY_SCENARIO = {
  rootId: 'frontend',
  childId: 'vue3',
  expectedRootSelected: 10,
  expectedRootCountable: 11,
} as const;
