import type { CategoryCode, PriorityCode, StatusCode } from '../url-state/types';

export interface TicketActivity {
  at: number;
  actor: string;
  text: string;
}

export interface Ticket {
  id: string;
  title: string;
  category: CategoryCode;
  status: StatusCode;
  priority: PriorityCode;
  assignee: string;
  createdAt: number;
  updatedAt: number;
  description: string;
  activity: TicketActivity[];
}

/** 确定性伪随机数（mulberry32），保证每次构建 / 刷新数据集完全一致。 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const ASSIGNEES = ['林晓', '陈默', '赵一帆', '周雨桐', '吴凯', '郑楠', '孙怡', '黄启铭'];

interface CategorySeed {
  code: CategoryCode;
  titles: string[];
  descriptions: string[];
}

const CATEGORY_SEEDS: CategorySeed[] = [
  {
    code: 'billing',
    titles: [
      '月度账单重复扣款，要求核实退款',
      '发票抬头信息错误，需要重新开具',
      '自动续费前未收到提醒短信',
      '退款超过 7 个工作日仍未到账',
      '企业版套餐升级后差价计算有误',
      '优惠券核销后订单金额未减免',
    ],
    descriptions: [
      '客户核对银行流水时发现同一账期出现两笔相同金额扣款，要求提供扣费明细并退回多扣款项。',
      '报销用发票的抬头与税号填写错误，财务退回后无法入账，希望尽快作废并重开。',
      '订阅自动续费扣款前未按约定发送提醒，客户对扣费金额存在争议。',
      '上月申请的退款流程显示已打款，但客户账户至今未收到，需要追查支付通道状态。',
      '从基础版升级到企业版后，系统按全额收取当月费用，未按剩余天数折算差价。',
      '结算页使用了满减优惠券但订单总价没有变化，客服需要核对券模板与适用范围。',
    ],
  },
  {
    code: 'account',
    titles: [
      '登录验证码短信一直收不到',
      '绑定手机号已停用，需要换绑',
      '收到异地登录提醒，请求核实',
      '密码重置邮件点击后链接失效',
      '子账号权限变更后无法访问报表',
      '实名认证信息与证件不一致',
    ],
    descriptions: [
      '多次请求短信验证码均未送达，手机信号与拦截设置已排查，影响正常登录。',
      '原绑定号码已停机注销，无法接收验证码，希望通过实名信息人工换绑。',
      '系统提示昨晚在境外设备登录，客户本人并未操作，要求冻结会话并排查。',
      '密码重置邮件中的链接打开后提示已过期，重新发送也无法完成重置。',
      '管理员调整子账号角色后，该账号访问数据报表时提示无权限，需要同步角色配置。',
      '实名认证提交的姓名与证件号不一致被驳回，客户需要修改认证资料后重新审核。',
    ],
  },
  {
    code: 'product',
    titles: [
      '数据导出 CSV 缺少自定义字段',
      '筛选条件保存后再次打开丢失',
      '移动端上传附件经常失败',
      '深色模式下弹窗按钮对比度不足',
      '批量编辑标签后列表未刷新',
      '富文本编辑器粘贴表格格式错乱',
    ],
    descriptions: [
      '导出的 CSV 只包含默认列，之前在列表中勾选的自定义字段没有出现在文件里。',
      '把常用筛选组合保存为视图后，隔天打开该视图条件被重置为默认值。',
      '在手机端上传超过 10MB 的附件时进度条卡住，切换网络后仍复现。',
      '深色模式下部分确认弹窗的主按钮与背景色过于接近，看不清可点击区域。',
      '批量给 20 条记录打标签成功，但列表仍显示旧标签，手动刷新后才更新。',
      '从 Excel 粘贴表格到富文本编辑器后，合并单元格与边框样式全部丢失。',
    ],
  },
  {
    code: 'logistics',
    titles: [
      '物流显示已签收但本人未收到包裹',
      '修改收货地址后包裹仍发往旧地址',
      '冷链订单中途温度记录异常',
      '跨境包裹清关资料缺失被扣留',
      '加急配送超时，要求补偿运费',
      '退换货上门取件时间多次改期',
    ],
    descriptions: [
      '快递轨迹显示包裹已由驿站签收，但客户称从未收到取件码，要求联系网点核查。',
      '发货前一天已在订单中修改地址，仓库面单仍打印旧地址，包裹已在途中。',
      '冷链运输的温度曲线在中转环节超过阈值 40 分钟，客户担心商品变质。',
      '跨境订单被海关要求补充收件人身份证信息，上传入口在小程序中找不到。',
      '选择次日达但实际用了三天，客户要求按服务承诺退还加急运费。',
      '预约的退换货取件连续两次被快递员改期，客户希望重新安排可靠时段。',
    ],
  },
  {
    code: 'technical',
    titles: [
      '工作台首屏偶尔白屏',
      '接口间歇返回 502 Bad Gateway',
      '实时通知 WebSocket 频繁断线',
      '千条数据批量操作请求超时',
      'Safari 下日期选择器无法弹出',
      '监控告警：图片 CDN 回源失败率升高',
    ],
    descriptions: [
      '部分用户反馈打开工作台后整页空白，控制台有资源加载失败记录，刷新后恢复。',
      '订单列表接口在高峰时段约 2% 的请求返回 502，网关日志指向上游连接池耗尽。',
      '通知中心的 WebSocket 每几分钟断开一次，自动重连后丢失期间的消息。',
      '对超过 500 条记录执行批量归档时前端 30 秒超时，后端任务实际仍在执行。',
      '在 macOS Safari 17 中点击日期筛选框无反应，Chrome 与 Edge 正常。',
      '图片 CDN 监控显示华东区域回源失败率从 0.1% 升至 3%，需要排查源站带宽。',
    ],
  },
];

const STATUS_FLOW: Record<StatusCode, Array<{ actor: string; text: string }>> = {
  open: [
    { actor: '系统', text: '工单已创建，进入待受理队列' },
    { actor: '值班调度', text: '根据分类分派给对应处理组' },
  ],
  in_progress: [
    { actor: '系统', text: '工单已创建，进入待受理队列' },
    { actor: '林晓', text: '已联系客户核实问题细节，正在排查' },
    { actor: '陈默', text: '定位到相关模块，准备修复方案' },
  ],
  resolved: [
    { actor: '系统', text: '工单已创建，进入待受理队列' },
    { actor: '赵一帆', text: '完成根因分析并提交修复' },
    { actor: '周雨桐', text: '修复已上线并验证通过，等待客户确认' },
  ],
  closed: [
    { actor: '系统', text: '工单已创建，进入待受理队列' },
    { actor: '吴凯', text: '问题处理完成，客户确认无异议' },
    { actor: '系统', text: '工单自动关闭并归档' },
  ],
};

const STATUS_POOL: StatusCode[] = [
  'open', 'open', 'open', 'in_progress', 'in_progress', 'in_progress',
  'resolved', 'resolved', 'closed', 'closed',
];
const PRIORITY_POOL: PriorityCode[] = [
  'low', 'low', 'normal', 'normal', 'normal', 'high', 'high', 'urgent',
];

const BASE_TIME = Date.UTC(2026, 10, 1, 1, 0, 0); // 2026-11-01 09:00 +08:00
const DAY_MS = 24 * 60 * 60 * 1000;

function buildTickets(): Ticket[] {
  const random = mulberry32(20261203);
  const tickets: Ticket[] = [];
  const total = 72;

  for (let index = 0; index < total; index += 1) {
    const seed = CATEGORY_SEEDS[index % CATEGORY_SEEDS.length];
    const titleIndex = Math.floor(random() * seed.titles.length);
    const id = `T-${1001 + index}`;
    const createdAt = BASE_TIME + Math.floor(random() * 32 * DAY_MS) + Math.floor(random() * 8 * 3600_000);
    const status = STATUS_POOL[Math.floor(random() * STATUS_POOL.length)];
    const priority = PRIORITY_POOL[Math.floor(random() * PRIORITY_POOL.length)];
    const assignee = ASSIGNEES[Math.floor(random() * ASSIGNEES.length)];
    const updatedAt = createdAt + Math.floor(random() * 3 * DAY_MS) + 10 * 60_000;

    const flow = STATUS_FLOW[status];
    const activity: TicketActivity[] = flow.map((entry, step) => ({
      at: createdAt + step * (3 + Math.floor(random() * 20)) * 60_000,
      actor: entry.actor,
      text: entry.text,
    }));

    tickets.push({
      id,
      title: seed.titles[titleIndex],
      category: seed.code,
      status,
      priority,
      assignee,
      createdAt,
      updatedAt: Math.max(updatedAt, activity.at(-1)?.at ?? updatedAt),
      description: seed.descriptions[titleIndex],
      activity,
    });
  }
  return tickets;
}

export const TICKETS: Ticket[] = buildTickets();
export const TICKET_IDS = new Set<string>(TICKETS.map((ticket) => ticket.id));

export function getTicketById(id: string): Ticket | undefined {
  return TICKETS.find((ticket) => ticket.id === id);
}
