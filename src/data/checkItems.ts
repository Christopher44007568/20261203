import type { CheckGroup, CheckItem, CheckStatus } from '../types';

export const TOTAL_ITEM_COUNT = 100_000;
export const ITEMS_PER_GROUP = 10_000;

interface GroupSeed {
  code: string;
  name: string;
  checks: string[];
  readings: ((rand: number) => string)[];
}

const GROUP_SEEDS: GroupSeed[] = [
  {
    code: 'PWR',
    name: '供电与电源系统',
    checks: ['市电输入电压采样', 'UPS 电池容量测试', '双路电源切换演练', 'PDU 负载均衡核对', '柴油发电机带载试验', '配电柜温升巡检'],
    readings: [
      (r) => `${(218 + r * 8).toFixed(1)} V`,
      (r) => `${(86 + r * 13).toFixed(1)} %`,
      (r) => `${(4 + r * 30).toFixed(0)} ms`,
    ],
  },
  {
    code: 'NET',
    name: '网络与通信链路',
    checks: ['核心交换机端口计数', '骨干链路延迟采样', '丢包率连续探测', 'DNS 解析一致性', 'BGP 邻居状态核对', '防火墙会话表水位'],
    readings: [
      (r) => `${(0.4 + r * 9).toFixed(2)} ms`,
      (r) => `${(r * 2.5).toFixed(2)} %`,
      (r) => `${(12 + r * 200).toFixed(0)} pkt/s`,
    ],
  },
  {
    code: 'SRV',
    name: '服务器硬件',
    checks: ['CPU 温度阈值巡检', '内存 ECC 错误计数', '磁盘 SMART 健康度', 'RAID 阵列状态核对', '风扇转速与异响检查', '主板指示灯巡检'],
    readings: [
      (r) => `${(38 + r * 32).toFixed(1)} ℃`,
      (r) => `${Math.floor(r * 5)} 次`,
      (r) => `${(92 + r * 8).toFixed(0)} %`,
    ],
  },
  {
    code: 'OS',
    name: '操作系统与内核',
    checks: ['内核版本与补丁基线', '系统盘使用率', '关键进程存活检查', '文件句柄占用水位', '时钟同步偏差', '日志轮转与磁盘占用'],
    readings: [
      (r) => `${(41 + r * 40).toFixed(1)} %`,
      (r) => `${(0.2 + r * 4).toFixed(2)} s`,
      (r) => `${(1 + r * 9).toFixed(1)} ms`,
    ],
  },
  {
    code: 'DB',
    name: '数据库服务',
    checks: ['主从复制延迟', '慢查询 TOP 分析', '连接池使用率', '死锁计数采样', '备份集可恢复性校验', '表空间增长趋势'],
    readings: [
      (r) => `${(0.1 + r * 8).toFixed(2)} s`,
      (r) => `${Math.floor(r * 40)} 条`,
      (r) => `${(30 + r * 65).toFixed(1)} %`,
    ],
  },
  {
    code: 'SEC',
    name: '安全与权限',
    checks: ['账号权限最小化审计', '证书有效期检查', '异常登录日志筛查', '防火墙策略命中核对', '漏洞扫描基线比对', '密钥轮换状态确认'],
    readings: [
      (r) => `${Math.floor(r * 30)} 天`,
      (r) => `${Math.floor(r * 12)} 个`,
      (r) => `${(r * 100).toFixed(0)} 条告警`,
    ],
  },
  {
    code: 'APP',
    name: '应用与中间件',
    checks: ['HTTP 健康端点探测', '接口 P95 响应时间', '消息队列积压深度', 'JVM 堆内存水位', '定时任务执行回执', '灰度实例流量分配'],
    readings: [
      (r) => `${(20 + r * 480).toFixed(0)} ms`,
      (r) => `${Math.floor(r * 5000)} 条`,
      (r) => `${(45 + r * 50).toFixed(1)} %`,
    ],
  },
  {
    code: 'STO',
    name: '存储与备份',
    checks: ['存储池容量水位', '快照数量与保留策略', '备份任务成功率', '跨机房复制链路', '坏块扫描进度', '对象存储生命周期'],
    readings: [
      (r) => `${(52 + r * 42).toFixed(1)} %`,
      (r) => `${Math.floor(r * 200)} 个`,
      (r) => `${(90 + r * 9.9).toFixed(2)} %`,
    ],
  },
  {
    code: 'MON',
    name: '监控与告警',
    checks: ['告警规则覆盖度核对', '采集 Agent 在线率', '通知渠道可达性', '仪表盘数据新鲜度', '静默规则有效期', '值班排班一致性'],
    readings: [
      (r) => `${(95 + r * 5).toFixed(2)} %`,
      (r) => `${Math.floor(r * 30)} s`,
      (r) => `${Math.floor(r * 8)} 条`,
    ],
  },
  {
    code: 'ENV',
    name: '环境与机房',
    checks: ['机房温湿度记录', '精密空调运行状态', '漏水检测绳告警', '消防气瓶压力检查', '门禁与视频联动', '机柜走线与标签核对'],
    readings: [
      (r) => `${(20 + r * 6).toFixed(1)} ℃`,
      (r) => `${(40 + r * 35).toFixed(0)} %RH`,
      (r) => `${(0.05 + r * 0.2).toFixed(2)} MPa`,
    ],
  },
];

export const CHECK_GROUPS: CheckGroup[] = GROUP_SEEDS.map((seed, index) => ({
  id: `group-${index + 1}`,
  code: seed.code,
  name: seed.name,
}));

/** 确定性伪随机数，保证每次加载生成完全相同的十万条数据。 */
function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

function pickStatus(rand: number): CheckStatus {
  if (rand < 0.32) return 'pending';
  if (rand < 0.82) return 'passed';
  return 'failed';
}

export function createCheckItems(seed = 20261203): CheckItem[] {
  const rand = mulberry32(seed);
  const items: CheckItem[] = [];
  let seq = 0;
  GROUP_SEEDS.forEach((seedGroup, groupIndex) => {
    const groupId = CHECK_GROUPS[groupIndex].id;
    for (let offset = 1; offset <= ITEMS_PER_GROUP; offset += 1) {
      seq += 1;
      const checkName = seedGroup.checks[Math.floor(rand() * seedGroup.checks.length)];
      const readingFn = seedGroup.readings[Math.floor(rand() * seedGroup.readings.length)];
      const status = pickStatus(rand());
      items.push({
        id: `chk-${String(seq).padStart(6, '0')}`,
        seq,
        groupId,
        code: `${seedGroup.code}-${String(offset).padStart(4, '0')}`,
        name: checkName,
        status,
        reading: readingFn(rand()),
      });
    }
  });
  return items;
}

/** 模块级单例：十万条数据只生成一次，行组件通过稳定 id 读取选择态。 */
export const CHECK_ITEMS: CheckItem[] = createCheckItems();

export function countByStatus(items: readonly CheckItem[]): Record<CheckStatus, number> {
  const counts: Record<CheckStatus, number> = { pending: 0, passed: 0, failed: 0 };
  for (const item of items) counts[item.status] += 1;
  return counts;
}
