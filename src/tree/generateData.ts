import {
  KIND_LABEL,
  type ArchiveDataset,
  type ArchiveNode,
  type IndexedNode,
  type NodeKind,
  type RetentionPeriod,
  type SecurityLevel,
} from './types';

export interface DatasetOptions {
  volumeCount: number;
  casesPerVolume: number;
  docsPerCase: number;
  seed: number;
}

export const DEFAULT_DATASET_OPTIONS: DatasetOptions = {
  volumeCount: 120,
  casesPerVolume: 42,
  docsPerCase: 19,
  seed: 20261203,
};

/** 确定性伪随机数生成器，保证每次加载的数据一致 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const DISTRICTS = [
  '西湖区', '拱墅区', '上城区', '滨江区', '余杭区', '临平区',
  '钱塘区', '萧山区', '富阳区', '临安区', '桐庐县', '淳安县',
];

const BUREAUS = [
  '发展和改革委员会', '财政局', '教育局', '卫生健康委员会', '交通运输局',
  '住房和城乡建设局', '水利局', '农业农村局', '文化和旅游局', '市场监督管理局',
  '生态环境局', '自然资源和规划局', '人力资源和社会保障局', '民政局', '档案馆',
];

const VOLUME_CATEGORIES = [
  '综合管理', '行政审批', '项目建设', '财务审计', '人事劳资',
  '政策法规', '监督检查', '应急管理', '数字化改革', '民生服务',
];

const CASE_TOPICS = [
  '重点工程建设', '营商环境优化', '生态环境保护', '历史文化遗产保护',
  '乡村振兴帮扶', '防汛抗旱应急', '教育“双减”落实', '医疗保障服务',
  '交通运输专项整治', '食品安全监管', '安全生产排查', '数字政务建设',
  '国有资产管理', '审计整改落实', '信访矛盾化解', '基层治理提升',
];

const DOC_TYPES = [
  '请示', '批复', '通知', '报告', '会议纪要', '实施方案',
  '工作总结', '验收意见', '台账清单', '协议书', '邀请函',
  '督办函', '统计报表', '现场检查记录', '专家论证意见',
];

const SECURITY_POOL: SecurityLevel[] = [
  '公开', '公开', '公开', '公开', '公开',
  '内部', '内部', '内部',
  '秘密', '秘密',
  '机密',
];

const RETENTION_POOL: RetentionPeriod[] = [
  '定期10年', '定期10年', '定期10年', '定期10年', '定期10年',
  '定期30年', '定期30年', '定期30年',
  '永久', '永久',
];

const FEATURED_VOLUMES: Array<{ title: string; caseTitle: string; docTitles: string[] }> = [
  {
    title: '2024年度非物质文化遗产（龙井茶采制技艺）特色卷宗',
    caseTitle: '龙井茶采制技艺传承、保护与标准化建设案卷',
    docTitles: [
      '关于龙井茶采摘季气候监测与品质分析的报告',
      '龙井茶传统炒制技艺传承人认定请示',
      '龙井茶地理标志保护专项检查记录',
      '龙井茶采制技艺进校园活动实施方案',
    ],
  },
  {
    title: '2023年度京杭大运河（杭州段）漕运文化与水工设施卷宗',
    caseTitle: '京杭大运河杭州段码头、漕运台账与遗产监测案卷',
    docTitles: [
      '京杭大运河杭州段古码头勘察验收意见',
      '漕运文化史料征集与编目工作总结',
      '大运河生态廊道建设项目会议纪要',
    ],
  },
  {
    title: '2022年度良渚古城遗址考古发掘与保护利用卷宗',
    caseTitle: '良渚古城外围水利系统考古调查案卷',
    docTitles: [
      '良渚古城遗址考古发掘专家论证意见',
      '良渚玉器出土文物建档台账清单',
      '良渚遗址保护总体规划批复',
    ],
  },
];

function pad(value: number, width: number): string {
  return String(value).padStart(width, '0');
}

function randomDate(rng: () => number): string {
  const start = Date.UTC(2018, 0, 1);
  const end = Date.UTC(2024, 11, 20);
  const ts = start + Math.floor(rng() * (end - start));
  const d = new Date(ts);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}

function pick<T>(rng: () => number, pool: readonly T[]): T {
  return pool[Math.floor(rng() * pool.length)];
}

/**
 * 生成三级档案数据集。
 * 默认规模：120 卷宗 × 42 案卷 × 19 文件 ≈ 100,920 个节点。
 */
export function createArchiveDataset(options: Partial<DatasetOptions> = {}): ArchiveDataset {
  const opts: DatasetOptions = { ...DEFAULT_DATASET_OPTIONS, ...options };
  const rng = mulberry32(opts.seed);
  const roots: ArchiveNode[] = [];
  const index = new Map<string, IndexedNode>();
  const totals: Record<NodeKind, number> = { volume: 0, case: 0, document: 0 };

  const register = (node: ArchiveNode, parentId: string | null, depth: number, ancestors: string[]): void => {
    const searchText = [
      node.title,
      node.code,
      node.origin,
      node.date,
      KIND_LABEL[node.kind],
      node.security,
      node.retention,
    ].join(' \u0001 ').toLowerCase();
    index.set(node.id, { node, parentId, depth, ancestorTitles: ancestors, searchText });
    totals[node.kind] += 1;
  };

  for (let v = 1; v <= opts.volumeCount; v += 1) {
    const featured = FEATURED_VOLUMES[v - 1];
    const district = pick(rng, DISTRICTS);
    const bureau = pick(rng, BUREAUS);
    const year = 2018 + Math.floor(rng() * 7);
    const category = pick(rng, VOLUME_CATEGORIES);
    const volumeCode = `DA-${year}-JZ-${pad(v, 3)}`;
    const volume: ArchiveNode = {
      id: `vol-${pad(v, 4)}`,
      kind: 'volume',
      title: featured ? featured.title : `${year}年度${district}${bureau}${category}卷宗`,
      code: volumeCode,
      date: randomDate(rng),
      origin: `${district}${bureau}`,
      security: pick(rng, SECURITY_POOL),
      retention: pick(rng, RETENTION_POOL),
      children: [],
    };
    register(volume, null, 0, []);
    roots.push(volume);

    for (let c = 1; c <= opts.casesPerVolume; c += 1) {
      const isFeaturedCase = featured && c === 1;
      const topic = pick(rng, CASE_TOPICS);
      const caseCode = `${volumeCode}-AJ-${pad(c, 3)}`;
      const caseNode: ArchiveNode = {
        id: `case-${pad(v, 4)}-${pad(c, 3)}`,
        kind: 'case',
        title: isFeaturedCase ? featured.caseTitle : `${topic}管理案卷（第${c}册）`,
        code: caseCode,
        date: randomDate(rng),
        origin: volume.origin,
        security: pick(rng, SECURITY_POOL),
        retention: pick(rng, RETENTION_POOL),
        children: [],
      };
      register(caseNode, volume.id, 1, [volume.title]);
      volume.children!.push(caseNode);

      for (let d = 1; d <= opts.docsPerCase; d += 1) {
        const featuredDocTitle = isFeaturedCase ? featured.docTitles[d - 1] : undefined;
        const docType = pick(rng, DOC_TYPES);
        const docTopic = pick(rng, CASE_TOPICS);
        const docCode = `${caseCode}-WJ-${pad(d, 3)}`;
        const doc: ArchiveNode = {
          id: `doc-${pad(v, 4)}-${pad(c, 3)}-${pad(d, 3)}`,
          kind: 'document',
          title: featuredDocTitle ?? `${year}年关于${docTopic}的${docType}`,
          code: docCode,
          date: randomDate(rng),
          origin: caseNode.origin,
          security: pick(rng, SECURITY_POOL),
          retention: pick(rng, RETENTION_POOL),
          pages: 1 + Math.floor(rng() * 120),
        };
        register(doc, caseNode.id, 2, [volume.title, caseNode.title]);
        caseNode.children!.push(doc);
      }
    }
  }

  return {
    roots,
    index,
    totals,
    totalNodes: totals.volume + totals.case + totals.document,
  };
}

let cachedDataset: ArchiveDataset | null = null;

/** 应用默认十万级数据集（模块级单例，避免重复生成） */
export function getDefaultDataset(): ArchiveDataset {
  if (!cachedDataset) {
    cachedDataset = createArchiveDataset();
  }
  return cachedDataset;
}
