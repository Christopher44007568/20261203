import type { OutlineNode } from './types';

export const DOCUMENT_TITLE = '超长工程文档：大纲树与正文同步指南';
export const FIRST_NODE_ID = 'outline-node-0001';

const CHAPTER_NAMES = [
  '文档架构与信息组织',
  '读者角色与阅读路径',
  '术语、标识与命名约定',
  '大纲树的数据模型',
  '多级折叠与可见行计算',
  '搜索过滤与结果定位',
  '拖放层级变更',
  '正文标题层级联动',
  '双向滚动定位',
  '键盘焦点与无障碍',
  '性能与长列表渲染',
  '测试、验收与回归',
];

const SECTION_NAMES = [
  '目标与适用范围',
  '现状与关键问题',
  '总体方案',
  '交互状态设计',
  '边界条件',
  '实施步骤',
  '风险与取舍',
  '验收标准',
];

const TOPIC_NAMES = [
  '概念模型',
  '状态流转',
  '数据结构',
  '事件契约',
  '渲染策略',
  '同步算法',
  '焦点管理',
  '滚动测量',
  '错误恢复',
  '可访问性检查',
];

const LEAF_NAMES = [
  '输入约束',
  '排序规则',
  '视觉反馈',
  '键盘快捷键',
  '自动化验证',
  '性能基线',
  '回归用例',
  '迁移说明',
];

const PARAGRAPH_TEMPLATES = [
  (title: string, code: string) =>
    `本节围绕「${title}」展开。${code} 用来把分散的界面行为收敛为可验证的状态变化，先明确输入、输出和不变量，再讨论实现顺序。`,
  (title: string, code: string) =>
    `在实现「${title}」时，应优先保证编号 ${code} 对应的节点身份稳定。折叠、过滤或拖动只会改变可见结构，不应让标题 ID 丢失或被重新生成。`,
  (_title: string, _code: string) =>
    `滚动同步采用测量而不是猜测：每次定位都以正文标题相对滚动容器的位置为准，并通过 rAF 合并高频滚动事件。这样即使标题层级在拖动后变化，也能重新计算锚点。`,
  (_title: string, _code: string) =>
    `键盘操作与鼠标操作共享同一套模型命令。方向键移动可见焦点，Alt 与方向键执行缩进、升级和排序，所有命令完成后都把焦点恢复到原节点。`,
  (_title: string, code: string) =>
    `验收时需要同时检查大纲 aria-level、正文 h1 至 h6、当前项样式和滚动位置。${code} 还应覆盖“搜索结果点击后清空查询”的回归路径。`,
];

function createParagraphs(title: string, code: string, seed: number): string[] {
  const first = PARAGRAPH_TEMPLATES[seed % PARAGRAPH_TEMPLATES.length](title, code);
  const second = PARAGRAPH_TEMPLATES[(seed + 2) % PARAGRAPH_TEMPLATES.length](title, code);
  const third =
    `维护建议：修改「${title}」前先运行类型检查和模型单测；若调整层级规则，请同步更新拖放计划、键盘命令和正文标题渲染。`;
  return [first, second, third];
}

export function createLongDocument(): OutlineNode[] {
  let counter = 0;
  const nextId = (): string => `outline-node-${String(++counter).padStart(4, '0')}`;

  return CHAPTER_NAMES.map((chapterName, chapterIndex) => {
    const chapterCode = String(chapterIndex + 1);
    const chapterTitle = `第 ${chapterIndex + 1} 章 ${chapterName}`;
    const chapter: OutlineNode = {
      id: nextId(),
      title: chapterTitle,
      paragraphs: createParagraphs(chapterTitle, chapterCode, chapterIndex),
      children: [],
    };

    for (let sectionIndex = 0; sectionIndex < 3; sectionIndex += 1) {
      const sectionCode = `${chapterCode}.${sectionIndex + 1}`;
      const sectionName = SECTION_NAMES[(chapterIndex + sectionIndex) % SECTION_NAMES.length];
      const sectionTitle = `${sectionCode} ${sectionName}`;
      const section: OutlineNode = {
        id: nextId(),
        title: sectionTitle,
        paragraphs: createParagraphs(sectionTitle, sectionCode, chapterIndex * 7 + sectionIndex),
        children: [],
      };
      chapter.children.push(section);

      for (let topicIndex = 0; topicIndex < 3; topicIndex += 1) {
        const topicCode = `${sectionCode}.${topicIndex + 1}`;
        const topicName = TOPIC_NAMES[(chapterIndex + sectionIndex + topicIndex) % TOPIC_NAMES.length];
        const topicTitle = `${topicCode} ${topicName}`;
        const topic: OutlineNode = {
          id: nextId(),
          title: topicTitle,
          paragraphs: createParagraphs(topicTitle, topicCode, chapterIndex + sectionIndex * 3 + topicIndex),
          children: [],
        };
        section.children.push(topic);

        for (let detailIndex = 0; detailIndex < 2; detailIndex += 1) {
          const detailCode = `${topicCode}.${detailIndex + 1}`;
          const detailName = TOPIC_NAMES[(topicIndex * 2 + detailIndex + chapterIndex) % TOPIC_NAMES.length];
          const detailTitle = `${detailCode} ${detailName}`;
          const detail: OutlineNode = {
            id: nextId(),
            title: detailTitle,
            paragraphs: createParagraphs(detailTitle, detailCode, topicIndex + detailIndex),
            children: [],
          };
          topic.children.push(detail);

          for (let leafIndex = 0; leafIndex < 2; leafIndex += 1) {
            const leafCode = `${detailCode}.${leafIndex + 1}`;
            const leafName = LEAF_NAMES[(detailIndex + leafIndex + chapterIndex) % LEAF_NAMES.length];
            const leafTitle = `${leafCode} ${leafName}`;
            const leaf: OutlineNode = {
              id: nextId(),
              title: leafTitle,
              paragraphs: createParagraphs(leafTitle, leafCode, leafIndex + detailIndex),
              children: [],
            };
            const termCode = `${leafCode}.1`;
            const termTitle = `${termCode} 最小验证项`;
            leaf.children.push({
              id: nextId(),
              title: termTitle,
              paragraphs: createParagraphs(termTitle, termCode, leafIndex),
              children: [],
            });
            detail.children.push(leaf);
          }
        }
      }
    }

    return chapter;
  });
}

export function getDefaultExpandedIds(roots: OutlineNode[]): Set<string> {
  const expanded = new Set<string>();
  const firstChapter = roots[0];
  if (!firstChapter) return expanded;
  expanded.add(firstChapter.id);
  const firstSection = firstChapter.children[0];
  if (firstSection) {
    expanded.add(firstSection.id);
    const firstTopic = firstSection.children[0];
    if (firstTopic) expanded.add(firstTopic.id);
  }
  return expanded;
}
