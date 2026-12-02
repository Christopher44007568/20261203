import type { EventType, Priority, TimelineEvent } from "../model/timeline";

const SERVICES = [
  "支付网关",
  "订单中心",
  "账户服务",
  "消息队列",
  "搜索集群",
  "风控引擎",
  "数据管道",
  "API 网关",
];

const OWNERS = ["林墨", "陈屿", "周遥", "许清", "宋一", "顾言", "方夏", "沈川"];

const TITLES: Record<EventType, string[]> = {
  error: [
    "支付回调成功率跌破阈值",
    "订单创建接口出现批量 5xx",
    "账户同步任务连续失败",
    "消息积压触发消费超时",
    "搜索节点返回空结果",
    "风控规则加载异常",
    "数据管道写入冲突",
    "网关连接池耗尽",
  ],
  warning: [
    "数据库连接使用率超过 85%",
    "缓存命中率持续下降",
    "队列消费延迟逼近水位线",
    "磁盘 IO 等待时间升高",
    "定时任务执行时间偏移",
    "副本同步延迟超过 30 秒",
    "接口 P99 延迟缓慢上升",
    "证书有效期不足 14 天",
  ],
  performance: [
    "首页首屏耗时出现抖动",
    "订单查询 P95 延迟上升",
    "批处理窗口超出预算",
    "图片服务带宽达到峰值",
    "报表查询触发慢 SQL",
    "缓存重建耗时过长",
    "冷启动时间高于基线",
    "跨区调用耗时翻倍",
  ],
  security: [
    "检测到异常登录尝试",
    "敏感接口调用频率异常",
    "依赖组件发现高危漏洞",
    "访问令牌轮换失败",
    "内部越权请求被拦截",
    "异常爬虫流量快速增加",
    "签名校验失败率上升",
    "审计日志出现断点",
  ],
  resolved: [
    "支付网关错误率恢复基线",
    "订单服务完成扩容",
    "缓存热点已完成迁移",
    "消息积压已全部消化",
    "安全策略完成灰度发布",
    "数据库连接池已恢复",
    "搜索索引重建完成",
    "链路抖动已自动恢复",
  ],
};

const DESCRIPTIONS: Record<EventType, string[]> = {
  error: ["影响线上核心链路", "用户请求出现可感知失败", "错误已进入自动熔断"],
  warning: ["当前服务仍可用", "需关注容量变化趋势", "阈值预计在两小时内触达"],
  performance: ["超出 SLO 基线", "部分请求延迟明显", "已开启采样与追踪"],
  security: ["已触发安全策略", "请求来源已被限流", "等待值班同学确认"],
  resolved: ["指标已回到正常区间", "变更完成并观察中", "未发现二次波动"],
};

const TAG_POOL = [
  "线上",
  "自动发现",
  "值班",
  "SLO",
  "容量",
  "变更",
  "P0 复现",
  "已通知",
];

function createRandom(seed: number) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 4294967296;
  };
}

function pad(value: number): string {
  return String(value).padStart(2, "0");
}

function localDateKey(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

function createEvents(): TimelineEvent[] {
  const random = createRandom(20261203);
  const pick = <T,>(items: readonly T[]): T =>
    items[Math.floor(random() * items.length)];
  const today = new Date();
  today.setHours(12, 0, 0, 0);
  const events: TimelineEvent[] = [];
  let issueNumber = 2201;

  for (let dayOffset = 0; dayOffset < 60; dayOffset += 1) {
    if (dayOffset > 1 && [3, 5].includes(dayOffset % 7)) continue;

    const day = new Date(today);
    day.setDate(today.getDate() - dayOffset);
    const dateKey = localDateKey(day);
    const eventCount = 9 + Math.floor(random() * 8);

    for (let index = 0; index < eventCount; index += 1) {
      const typeRoll = random();
      const type: EventType =
        typeRoll < 0.3
          ? "error"
          : typeRoll < 0.53
            ? "warning"
            : typeRoll < 0.71
              ? "performance"
              : typeRoll < 0.84
                ? "security"
                : "resolved";
      const priorityRoll = random();
      const priority: Priority =
        priorityRoll < 0.08
          ? "P0"
          : priorityRoll < 0.35
            ? "P1"
            : priorityRoll < 0.78
              ? "P2"
              : "P3";
      const service = pick(SERVICES);
      const timestamp = new Date(day);
      timestamp.setHours(
        Math.floor(6 + random() * 17),
        Math.floor(random() * 60),
        Math.floor(random() * 60),
      );
      const tagOne = pick(TAG_POOL);
      const tagTwo = pick(TAG_POOL);

      events.push({
        id: `evt-${issueNumber}`,
        title: pick(TITLES[type]),
        description: pick(DESCRIPTIONS[type]),
        type,
        timestamp: timestamp.toISOString(),
        dateKey,
        issueKey: `${service.slice(0, 1)}-${issueNumber}`,
        service,
        owner: pick(OWNERS),
        durationMinutes:
          type === "resolved"
            ? 4 + Math.floor(random() * 28)
            : 12 + Math.floor(random() * 190),
        priority,
        tags: tagOne === tagTwo ? [tagOne] : [tagOne, tagTwo],
      });
      issueNumber += 1;
    }
  }

  return events.sort(
    (eventA, eventB) =>
      new Date(eventB.timestamp).getTime() -
      new Date(eventA.timestamp).getTime(),
  );
}

export const initialEvents = createEvents();
