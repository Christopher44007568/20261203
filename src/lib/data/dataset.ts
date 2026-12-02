import type { Dataset, Group, Priority, Project, Side } from '../types';

export const DATASET_SEED = 20261203;
export const PROJECT_COUNT = 12000;

interface GroupSeed {
  id: string;
  code: string;
  name: string;
  color: string;
  /** Relative weight for distributing projects. */
  weight: number;
}

const GROUP_SEEDS: GroupSeed[] = [
  { id: 'g-infra', code: 'INF', name: '基础架构', color: '#4f7cff', weight: 14 },
  { id: 'g-data', code: 'DAT', name: '数据平台', color: '#0ea5a4', weight: 13 },
  { id: 'g-frontend', code: 'FED', name: '前端体验', color: '#e056a0', weight: 12 },
  { id: 'g-mobile', code: 'MOB', name: '移动客户端', color: '#8b5cf6', weight: 10 },
  { id: 'g-security', code: 'SEC', name: '安全合规', color: '#dc2626', weight: 8 },
  { id: 'g-ai', code: 'AIM', name: '智能算法', color: '#d97706', weight: 12 },
  { id: 'g-ops', code: 'OPS', name: '运维监控', color: '#16a34a', weight: 9 },
  { id: 'g-biz', code: 'BIZ', name: '业务系统', color: '#0284c7', weight: 11 },
  { id: 'g-growth', code: 'GRW', name: '增长营销', color: '#db2777', weight: 7 },
  { id: 'g-i18n', code: 'I18N', name: '国际化', color: '#65a30d', weight: 5 },
  { id: 'g-qa', code: 'QA', name: '质量测试', color: '#7c3aed', weight: 6 },
  { id: 'g-devx', code: 'DVX', name: '研发效能', color: '#0891b2', weight: 7 },
];

const NAME_VERBS = [
  '重构', '升级', '治理', '建设', '优化', '迁移', '接入', '打磨', '孵化', '落地',
  '自动化', '可视化', '智能化', '平台化', '标准化', '高可用', '高性能', '零信任',
];

const NAME_NOUNS = [
  '订单链路', '用户中心', '支付网关', '消息队列', '搜索服务', '推荐引擎', '权限体系',
  '日志平台', '指标看板', '告警规则', '发布流水线', '配置中心', '网关路由', '缓存层',
  '数据库集群', '对象存储', 'CDN 调度', '登录鉴权', '风控决策', '风控模型', '标签体系',
  '实时数仓', '离线报表', '数据血缘', '特征平台', '模型训练', '推理服务', '向量检索',
  '设计系统', '组件库', '渲染引擎', '首屏性能', '无障碍', '暗黑模式', '多端同步',
  '推送通道', '离线包', '崩溃监控', '灰度发布', 'AB 实验', '埋点治理', '客服工单',
  '计费账单', '发票服务', '库存同步', '履约调度', '会员等级', '积分商城', '优惠券引擎',
];

const OWNER_SURNAMES = ['王', '李', '张', '刘', '陈', '杨', '赵', '黄', '周', '吴', '徐', '孙', '胡', '朱', '高', '林', '何', '郭', '马', '罗'];
const OWNER_GIVEN = ['伟', '芳', '娜', '敏', '静', '磊', '军', '洋', '勇', '艳', '杰', '涛', '明', '超', '秀英', '霞', '平', '刚', '桂英', '子涵', '雨泽', '欣怡', '梓萱', '浩然'];

const TAGS_POOL = ['核心', '技术债', 'Q4 交付', '客户侧', '内部工具', '成本优化', '稳定性', '体验', '合规', '实验中', '待评审', '已上线', '跨团队', '紧急'];

/** Deterministic 32-bit PRNG (mulberry32). */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length)];
}

function weightedGroup(rng: () => number, groups: GroupSeed[]): GroupSeed {
  const total = groups.reduce((sum, g) => sum + g.weight, 0);
  let roll = rng() * total;
  for (const group of groups) {
    roll -= group.weight;
    if (roll <= 0) return group;
  }
  return groups[groups.length - 1];
}

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

/**
 * Builds the full local dataset deterministically.
 * The same seed always yields the same ids, names and initial layout.
 */
export function generateDataset(seed: number = DATASET_SEED, count: number = PROJECT_COUNT): Dataset {
  const rng = mulberry32(seed);
  const groups: Group[] = GROUP_SEEDS.map((g, index) => ({
    id: g.id,
    name: g.name,
    color: g.color,
    order: index,
  }));

  const groupSeq = new Map<string, number>();
  const projects: Project[] = [];
  const usedNames = new Set<string>();

  for (let i = 0; i < count; i += 1) {
    const groupSeed = weightedGroup(rng, GROUP_SEEDS);
    const seq = (groupSeq.get(groupSeed.id) ?? 0) + 1;
    groupSeq.set(groupSeed.id, seq);

    let name = '';
    for (let attempt = 0; attempt < 8; attempt += 1) {
      const candidate = `${pick(rng, NAME_VERBS)}${pick(rng, NAME_NOUNS)}${rng() > 0.55 ? ` ${pad(Math.floor(rng() * 90) + 10, 2)} 期` : ''}`;
      if (!usedNames.has(candidate)) {
        name = candidate;
        usedNames.add(candidate);
        break;
      }
      name = candidate;
    }

    const priorityRoll = rng();
    const priority: Priority = priorityRoll < 0.18 ? 'P0' : priorityRoll < 0.62 ? 'P1' : 'P2';
    const month = 9 + Math.floor(rng() * 3);
    const day = 1 + Math.floor(rng() * 28);
    const tagCount = 2 + Math.floor(rng() * 2);
    const tags = new Set<string>();
    while (tags.size < tagCount) tags.add(pick(rng, TAGS_POOL));

    projects.push({
      id: `PRJ-${pad(i + 1, 6)}`,
      code: `${groupSeed.code}-${pad(seq, 4)}`,
      name,
      groupId: groupSeed.id,
      owner: `${pick(rng, OWNER_SURNAMES)}${pick(rng, OWNER_GIVEN)}`,
      priority,
      updatedAt: `2026-${pad(month, 2)}-${pad(day, 2)}`,
      progress: Math.floor(rng() * 101),
      tags: [...tags],
    });
  }

  return {
    groups,
    projects,
    seed,
    generatedAt: new Date(2026, 11, 3).toISOString(),
  };
}

/**
 * Deterministic initial placement: roughly one quarter of projects start on
 * the right (already selected) side so both columns are populated at once.
 * Uses id hashing so the split is stable regardless of array order.
 */
export function createInitialLocations(projects: readonly Project[]): Record<string, Side> {
  const locations: Record<string, Side> = {};
  for (const project of projects) {
    let hash = 0;
    for (let i = 0; i < project.id.length; i += 1) {
      hash = (Math.imul(hash, 31) + project.id.charCodeAt(i)) | 0;
    }
    locations[project.id] = Math.abs(hash) % 4 === 0 ? 'right' : 'left';
  }
  return locations;
}

function isValidDataset(value: unknown): value is Dataset {
  if (typeof value !== 'object' || value === null) return false;
  const raw = value as Partial<Dataset>;
  return Array.isArray(raw.groups) && Array.isArray(raw.projects) && raw.projects.length > 0;
}

/**
 * Loads all data locally: first tries the generated JSON fixture served from
 * /data/projects.json; falls back to the bundled deterministic generator
 * (also used by unit tests and file:// opens). No network/remote calls.
 */
export async function loadDataset(): Promise<Dataset> {
  try {
    const base = import.meta.env?.BASE_URL ?? '/';
    const url = `${base.endsWith('/') ? base : `${base}/`}data/projects.json`;
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(`local dataset HTTP ${response.status}`);
    const json: unknown = await response.json();
    if (isValidDataset(json)) return json;
    throw new Error('local dataset shape invalid');
  } catch {
    return generateDataset();
  }
}
