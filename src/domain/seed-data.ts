import type {
  LegacyDataset,
  LegacyDraft,
  LegacyProject,
  LegacyTask,
  LegacyTag,
  LegacyView,
} from "./types";

const projects: Array<Omit<LegacyProject, "sortIndex" | "createdAt" | "updatedAt">> = [
  { id: "p01", title: "产品路线图", folder: "产品", color: "#356c5f", pinned: true },
  { id: "p02", title: "官网改版", folder: "设计", color: "#d28355", pinned: false },
  { id: "p03", title: "设计系统 2.0", folder: "设计", color: "#7a6bb5", pinned: true },
  { id: "p04", title: "移动端体验", folder: "工程", color: "#5488b5", pinned: false },
  { id: "p05", title: "增长实验", folder: "运营", color: "#ca6e78", pinned: false },
  { id: "p06", title: "客户反馈库", folder: "产品", color: "#b18a3d", pinned: false },
  { id: "p07", title: "内容日历", folder: "运营", color: "#8a9a52", pinned: false },
  { id: "p08", title: "品牌手册", folder: "设计", color: "#a86b48", pinned: false },
  { id: "p09", title: "新人上手", folder: "运营", color: "#4d8c89", pinned: false },
  { id: "p10", title: "数据看板", folder: "工程", color: "#5e77a8", pinned: false },
  { id: "p11", title: "国际化", folder: "工程", color: "#9c647f", pinned: false },
  { id: "p12", title: "订阅与账单", folder: "产品", color: "#82753f", pinned: false },
  { id: "p13", title: "可访问性", folder: "设计", color: "#5b8c6f", pinned: false },
  { id: "p14", title: "搜索质量", folder: "工程", color: "#7d698b", pinned: false },
  { id: "p15", title: "通知中心", folder: "产品", color: "#b26953", pinned: false },
  { id: "p16", title: "团队知识库", folder: "运营", color: "#547b8b", pinned: false },
  { id: "p17", title: "春季活动", folder: "运营", color: "#bd8357", pinned: false },
  { id: "p18", title: "架构升级", folder: "工程", color: "#566b8c", pinned: false },
  { id: "p19", title: "产品手册", folder: "产品", color: "#89744e", pinned: false },
  { id: "p20", title: "组件实验室", folder: "设计", color: "#6e778e", pinned: false },
];

const taskTitles = [
  "梳理本季度核心目标",
  "补充竞品能力对照表",
  "更新桌面端交互稿",
  "Review 首页无障碍路径",
  "整理客户访谈关键结论",
  "补充移动端离线场景",
  "完成筛选器边界用例",
  "对齐下一版设计令牌",
  "撰写发布说明初稿",
  "检查埋点字段命名",
  "整理内容排期与负责人",
  "更新空状态插画",
  "拆分搜索结果排序逻辑",
  "验证订阅取消流程",
  "补充通知偏好设置",
  "建立知识库目录结构",
  "修复列表滚动性能问题",
  "补全中文与英文文案",
  "确认活动落地页结构",
  "评估旧版缓存清理方案",
  "整理本周风险与依赖",
  "形成迁移验收清单",
  "补充键盘导航说明",
  "更新团队周报模板",
];

const taskBodies = [
  "把目标拆成可验证的交付项，并标记依赖关系。",
  "记录待确认的问题、负责人和下一次同步时间。",
  "对照现有组件检查间距、层级和交互反馈。",
  "补充截图、数据来源和验收标准，便于后续复盘。",
  "保留原始反馈摘录，避免在整理时丢失上下文。",
  "覆盖弱网、断网和重新连接后的数据一致性。",
  "把边界条件列成测试清单，逐项勾选验证结果。",
  "先同步范围，再补充实现细节和影响模块。",
  "需要与产品、设计和工程三方共同确认。",
  "把临时结论写在这里，最终版本会进入知识库。",
];

const tags: LegacyTag[] = [
  { id: "t01", name: "产品", color: "#356c5f" },
  { id: "t02", name: "设计", color: "#d28355" },
  { id: "t03", name: "工程", color: "#5488b5" },
  { id: "t04", name: "体验", color: "#7a6bb5" },
  { id: "t05", name: "文案", color: "#b18a3d" },
  { id: "t06", name: "调研", color: "#ca6e78" },
  { id: "t07", name: "性能", color: "#5b8c6f" },
  { id: "t08", name: "无障碍", color: "#8a9a52" },
  { id: "t09", name: "发布", color: "#a86b48" },
  { id: "t10", name: "数据", color: "#5e77a8" },
  { id: "t11", name: "风险", color: "#9c647f" },
  { id: "t12", name: "本周", color: "#82753f" },
];

const views: LegacyView[] = [
  { id: "v01", name: "我的今天", mode: "list", filter: "assigned:me AND due:<tomorrow", pinned: true },
  { id: "v02", name: "产品路线", mode: "board", filter: "folder:产品", pinned: false },
  { id: "v03", name: "设计评审", mode: "board", filter: "tag:设计", pinned: false },
  { id: "v04", name: "等待反馈", mode: "list", filter: "status:review", pinned: false },
  { id: "v05", name: "本周完成", mode: "list", filter: "completed:last-7d", pinned: false },
  { id: "v06", name: "高优先级", mode: "list", filter: "priority:high", pinned: false },
];

function isoDate(dayOffset: number, hour = 9): string {
  const base = Date.UTC(2026, 10, 2, hour, 15, 0);
  return new Date(base + dayOffset * 86_400_000).toISOString();
}

function buildProjects(): LegacyProject[] {
  return projects.map((project, index) => ({
    ...project,
    sortIndex: index,
    createdAt: isoDate(-(projects.length - index) * 3),
    updatedAt: isoDate(index % 12, 16),
  }));
}

function buildTasks(projectList: LegacyProject[], tagList: LegacyTag[]): LegacyTask[] {
  const tasks: LegacyTask[] = [];
  const total = 164;
  for (let index = 0; index < total; index += 1) {
    const project = projectList[index % projectList.length];
    const done = index % 9 < 4;
    const labelCount = index % 3 === 0 ? 2 : 1;
    const labels = [
      tagList[(index + 1) % tagList.length].id,
      ...(labelCount > 1 ? [tagList[(index + 7) % tagList.length].id] : []),
    ];
    tasks.push({
      id: `task-${String(index + 1).padStart(3, "0")}`,
      projectId: project.id,
      title: `${taskTitles[index % taskTitles.length]}${index >= taskTitles.length ? ` · ${Math.floor(index / taskTitles.length) + 1}` : ""}`,
      body: taskBodies[index % taskBodies.length],
      done,
      priority: index % 11 === 0 ? "high" : index % 4 === 0 ? "low" : "normal",
      labels,
      createdAt: isoDate(index % 28 - 14, 10),
      updatedAt: isoDate(index % 21, 15),
    });
  }
  return tasks;
}

function buildDrafts(projectList: LegacyProject[]): LegacyDraft[] {
  return [
    {
      id: "draft-01",
      projectId: projectList[0].id,
      title: "Q1 目标总结",
      body: "把季度目标收敛到三个可衡量的结果，并补充负责人。",
      updatedAt: isoDate(-4, 11),
    },
    {
      id: "draft-02",
      projectId: projectList[0].id,
      title: "Q1 目标总结",
      body: "把季度目标收敛到三个可衡量的结果，并补充负责人与验收标准。",
      updatedAt: isoDate(-2, 18),
    },
    {
      id: "draft-03",
      projectId: projectList[2].id,
      title: "令牌命名规则",
      body: "颜色令牌使用语义命名，间距保持 4 的倍数。",
      updatedAt: isoDate(-6, 14),
    },
    {
      id: "draft-04",
      projectId: projectList[2].id,
      title: "令牌命名规则",
      body: "颜色令牌使用语义命名，间距保持 4 的倍数，补充深浅主题映射。",
      updatedAt: isoDate(-3, 9),
    },
    {
      id: "draft-05",
      projectId: projectList[5].id,
      title: "反馈标签草案",
      body: "先按使用场景、阻塞程度和产品模块三个维度归类。",
      updatedAt: isoDate(-8, 16),
    },
    {
      id: "draft-06",
      projectId: projectList[7].id,
      title: "语气示例",
      body: "清晰、克制，优先解释原因而不是堆叠形容词。",
      updatedAt: isoDate(-5, 13),
    },
    {
      id: "draft-07",
      projectId: projectList[10].id,
      title: "多语言验收",
      body: "检查长文案换行、日期格式以及从右到左布局。",
      updatedAt: isoDate(-1, 10),
    },
    {
      id: "draft-08",
      projectId: projectList[15].id,
      title: "知识库入口",
      body: "从项目详情页提供稳定的知识库入口，不依赖临时链接。",
      updatedAt: isoDate(-7, 17),
    },
  ];
}

export function createLegacyDataset(): LegacyDataset {
  const projectList = buildProjects();
  return {
    schemaVersion: "1.4",
    workspace: {
      name: "青山产品工作室",
      owner: "林澈",
      createdAt: "2025-03-18T02:30:00.000Z",
    },
    projects: projectList,
    tasks: buildTasks(projectList, tags),
    tags,
    views,
    preferences: {
      theme: "light",
      accent: "#356c5f",
      sidebarWidth: 248,
      density: "comfortable",
      lastProjectId: "p01",
      weekStartsOn: 1,
      notifications: true,
      legacyPreview: true,
      autoArchiveDays: 30,
      reduceMotion: false,
      language: "zh-CN",
      timezone: "Asia/Shanghai",
    },
    drafts: buildDrafts(projectList),
  };
}

export function createEmptyLegacyDataset(): LegacyDataset {
  return {
    schemaVersion: "1.4",
    workspace: {
      name: "青山产品工作室",
      owner: "林澈",
      createdAt: "2025-03-18T02:30:00.000Z",
    },
    projects: [],
    tasks: [],
    tags: [],
    views: [],
    preferences: {
      theme: "light",
      accent: "#356c5f",
      sidebarWidth: 248,
      density: "comfortable",
      lastProjectId: null,
      weekStartsOn: 1,
      notifications: true,
      legacyPreview: true,
      autoArchiveDays: 30,
      reduceMotion: false,
      language: "zh-CN",
      timezone: "Asia/Shanghai",
    },
    drafts: [],
  };
}
