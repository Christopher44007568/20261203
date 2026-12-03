import {
  CATEGORIES,
  PRIORITIES,
  PRIORITY_RANK,
  STATUSES,
  type Category,
  type RecordItem,
} from '../types'

export const SAMPLE_SIZE = 248
export const SHRINK_RATIO = 0.55
const SEED = 20261203

function mulberry32(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function pick<T>(rnd: () => number, pool: readonly T[]): T {
  return pool[Math.floor(rnd() * pool.length)]
}

const TITLE_POOL: Record<Category, string[]> = {
  客户工单: [
    '账单争议工单处理',
    '客户投诉升级跟进',
    '专线开通申请',
    '现场服务预约改期',
    '工单回访满意度复核',
    '大客户故障应急响应',
  ],
  设备维护: [
    '中央空调机组检修',
    '边缘网关更换',
    '数据中心机房隐患复查',
    '消防联动测试',
    'UPS 电池组维护',
    '门禁控制器固件升级',
  ],
  财务报销: [
    '差旅费用付款申请',
    '差旅费用报销审核',
    '设备采购款项季度对账',
    '运维服务费发票核验',
    '预付款核销处理',
    '费用冲红申请',
  ],
  合同审批: [
    '云服务采购协议风险复核',
    '外包服务订单风险复核',
    '场地租赁合同审批',
    '年度运维框架合同用印申请',
    '供应商保密协议签署',
    '合同续签条款评审',
  ],
  巡检任务: [
    '食堂卫生专项巡查',
    '食堂卫生现场抽检',
    '配电房季度巡检',
    '弱电机房环境巡检',
    '消防设施月度巡检',
    '电梯安全例行检查',
  ],
  库存物料: [
    '医用耗材包报废登记',
    '安全防护装备报废登记',
    '网络交换机盘点',
    '医用耗材包补货',
    '办公用品批次报废登记',
    '备品备件库位调整',
  ],
}

const OWNERS = [
  '冯子墨',
  '王雅静',
  '杨若曦',
  '郑思远',
  '沈知夏',
  '吴浩然',
  '褚天佑',
  '蒋一帆',
  '周雨桐',
  '朱承宇',
  '林晓峰',
]

const TAG_POOL = [
  '线上',
  '合规',
  '西南区',
  '重点客户',
  '现场',
  'SLA',
  '华北区',
  '华南区',
  '年度项目',
  '加急',
  '跨部门',
  '华东区',
]

function dateInPast(rnd: () => number, now: number, maxDaysAgo: number): string {
  const offset = rnd() * maxDaysAgo * 24 * 3600 * 1000
  return new Date(now - offset).toISOString()
}

export function generateRecords(count: number = SAMPLE_SIZE): RecordItem[] {
  const rnd = mulberry32(SEED)
  const now = Date.now()
  const list: RecordItem[] = []
  for (let i = 0; i < count; i++) {
    const seq = 10001 + i
    const category = pick(rnd, CATEGORIES)
    const titleBase = pick(rnd, TITLE_POOL[category])
    const tagCount = 1 + Math.floor(rnd() * 3)
    const tags = new Set<string>()
    while (tags.size < tagCount) tags.add(pick(rnd, TAG_POOL))
    const createdAt = dateInPast(rnd, now, 200)
    const updatedAt = new Date(
      Math.min(now, new Date(createdAt).getTime() + rnd() * 120 * 24 * 3600 * 1000),
    ).toISOString()
    list.push({
      id: `REC-${seq}`,
      seq,
      title: `${titleBase} #${String(i + 1).padStart(4, '0')}`,
      category,
      status: pick(rnd, STATUSES),
      priority: pick(rnd, PRIORITIES),
      owner: pick(rnd, OWNERS),
      tags: [...tags],
      amount: Math.round((1000 + rnd() * 899000) * 100) / 100,
      updatedAt,
      createdAt,
    })
  }
  return list.sort(
    (a, b) =>
      new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime() ||
      PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority],
  )
}

export function shrinkRecords(records: RecordItem[]): RecordItem[] {
  const rnd = mulberry32(SEED ^ 0x9e3779b9)
  const keepCount = Math.max(1, Math.round(records.length * (1 - SHRINK_RATIO)))
  const shuffled = [...records]
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1))
    ;[shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]]
  }
  const kept = new Set(shuffled.slice(0, keepCount).map((item) => item.id))
  return records.filter((item) => kept.has(item.id))
}
