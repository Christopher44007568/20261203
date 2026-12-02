import type { CatalogNode, NodeType } from './types';

export const TARGET_NODE_COUNT = 100_000;

export interface Catalog {
  /** Nodes in DFS preorder; array index is the preorder index (tin). */
  nodes: CatalogNode[];
  byId: Map<string, number>;
  generatedAt: number;
  seed: number;
}

interface DomainSeed {
  name: string;
  code: string;
  categories: string[];
}

const DOMAINS: DomainSeed[] = [
  { name: '交易域', code: 'd_trade', categories: ['订单管理', '交易流水', '退款售后', '购物车', '结算账单', '促销交易', '履约订单', '交易对账'] },
  { name: '用户域', code: 'd_user', categories: ['用户档案', '账户体系', '会员等级', '标签画像', '登录认证', '客户关系', '实名信息', '用户行为'] },
  { name: '商品域', code: 'd_product', categories: ['商品中心', '类目管理', '库存管理', '价格体系', '品牌管理', '规格管理', '商品评价', '上下架管理'] },
  { name: '营销域', code: 'd_marketing', categories: ['优惠券', '活动管理', '满减促销', '拼团秒杀', '直播营销', '积分体系', '广告投放', '渠道推广'] },
  { name: '支付域', code: 'd_payment', categories: ['支付订单', '渠道对账', '钱包账户', '退款资金', '清算结算', '风控验签', '发票管理', '备付金管理'] },
  { name: '物流域', code: 'd_logistics', categories: ['运单管理', '仓储库存', '配送调度', '运费计算', '签收轨迹', '退货物流', '仓网规划', '快递渠道'] },
  { name: '风控域', code: 'd_risk', categories: ['风险事件', '规则引擎', '黑名单', '欺诈识别', '信用评估', '告警处置', '合规审计', '设备指纹'] },
  { name: '财务域', code: 'd_finance', categories: ['总账凭证', '应收应付', '成本核算', '收入确认', '税务管理', '预算管理', '资金计划', '财务报表'] },
  { name: '供应链域', code: 'd_supply', categories: ['采购订单', '供应商管理', '生产计划', '原材料管理', '质检管理', '入库出库', '供应链金融', '需求预测'] },
  { name: '客服域', code: 'd_service', categories: ['工单管理', '在线会话', '投诉处理', '知识库', '客服质检', '满意度管理', '退换货服务', '呼叫中心'] }
];

const TABLE_SUFFIXES = ['主表', '明细', '流水', '日志', '快照', '汇总', '关系', '档案', '配置', '事件', '统计', '映射'];

interface FieldRoot {
  code: string;
  name: string;
}

const FIELD_ROOTS: FieldRoot[] = [
  { code: 'id', name: '主键ID' }, { code: 'no', name: '编号' }, { code: 'name', name: '名称' },
  { code: 'status', name: '状态' }, { code: 'amount', name: '金额' }, { code: 'qty', name: '数量' },
  { code: 'price', name: '单价' }, { code: 'total', name: '总额' }, { code: 'rate', name: '比率' },
  { code: 'score', name: '评分' }, { code: 'count', name: '次数' }, { code: 'time', name: '时间' },
  { code: 'date', name: '日期' }, { code: 'created_at', name: '创建时间' }, { code: 'updated_at', name: '更新时间' },
  { code: 'operator', name: '操作人' }, { code: 'owner', name: '负责人' }, { code: 'org', name: '组织' },
  { code: 'dept', name: '部门' }, { code: 'channel', name: '渠道' }, { code: 'source', name: '来源' },
  { code: 'type', name: '类型' }, { code: 'category', name: '分类' }, { code: 'level', name: '等级' },
  { code: 'tag', name: '标签' }, { code: 'phone', name: '手机号' }, { code: 'email', name: '邮箱' },
  { code: 'address', name: '地址' }, { code: 'region', name: '地区' }, { code: 'city', name: '城市' },
  { code: 'country', name: '国家' }, { code: 'zip', name: '邮编' }, { code: 'lat', name: '纬度' },
  { code: 'lng', name: '经度' }, { code: 'remark', name: '备注' }, { code: 'description', name: '描述' },
  { code: 'reason', name: '原因' }, { code: 'result', name: '结果' }, { code: 'error_msg', name: '错误信息' },
  { code: 'version', name: '版本号' }, { code: 'batch_no', name: '批次号' }, { code: 'trace_no', name: '追踪号' },
  { code: 'ref_no', name: '关联单号' }, { code: 'parent_id', name: '父级ID' }, { code: 'flag', name: '标志位' },
  { code: 'enabled', name: '启用标志' }, { code: 'deleted', name: '删除标志' }, { code: 'priority', name: '优先级' },
  { code: 'weight', name: '重量' }, { code: 'volume', name: '体积' }, { code: 'length', name: '长度' },
  { code: 'width', name: '宽度' }, { code: 'height', name: '高度' }, { code: 'tax', name: '税额' },
  { code: 'discount', name: '折扣' }, { code: 'fee', name: '费用' }, { code: 'balance', name: '余额' },
  { code: 'credit', name: '额度' }, { code: 'risk_score', name: '风险分' }, { code: 'audit_status', name: '审核状态' },
  { code: 'approver', name: '审批人' }, { code: 'approved_at', name: '审批时间' }, { code: 'shipment_no', name: '运单号' },
  { code: 'warehouse', name: '仓库' }, { code: 'sku_code', name: 'SKU编码' }, { code: 'spu_code', name: 'SPU编码' },
  { code: 'barcode', name: '条码' }, { code: 'coupon_code', name: '优惠券码' }, { code: 'campaign_id', name: '活动ID' },
  { code: 'pay_no', name: '支付流水' }, { code: 'refund_no', name: '退款单号' }, { code: 'invoice_no', name: '发票号' },
  { code: 'contract_no', name: '合同号' }, { code: 'supplier', name: '供应商' }, { code: 'customer_id', name: '客户ID' },
  { code: 'member_id', name: '会员ID' }, { code: 'account_no', name: '账户号' }, { code: 'bank_code', name: '银行编码' },
  { code: 'card_no', name: '卡号' }, { code: 'currency', name: '币种' }, { code: 'exchange_rate', name: '汇率' },
  { code: 'settle_no', name: '结算号' }, { code: 'recon_batch', name: '对账批次' }, { code: 'log_content', name: '日志内容' },
  { code: 'event_type', name: '事件类型' }, { code: 'device_fp', name: '设备指纹' }, { code: 'ip', name: 'IP地址' },
  { code: 'user_agent', name: 'User-Agent' }, { code: 'session_id', name: '会话ID' }
];

const EXTRA_QUALIFIERS: Array<{ code: string; name: string }> = [
  { code: 'snapshot', name: '快照' }, { code: 'history', name: '历史' }, { code: 'summary', name: '汇总' },
  { code: 'config', name: '配置' }, { code: 'extension', name: '扩展' }, { code: 'attribute', name: '属性' },
  { code: 'statistics', name: '统计' }, { code: 'relation', name: '关联' }, { code: 'mapping', name: '映射' },
  { code: 'archive', name: '归档' }
];

const TABLES_PER_CATEGORY = 12;

function columnSpec(tableOrdinal: number, columnOrdinal: number): FieldRoot {
  const cycle = Math.floor(columnOrdinal / FIELD_ROOTS.length);
  const root = FIELD_ROOTS[columnOrdinal % FIELD_ROOTS.length];
  if (cycle === 0) return root;
  const qualifier = EXTRA_QUALIFIERS[(columnOrdinal + tableOrdinal) % EXTRA_QUALIFIERS.length];
  return { code: `${root.code}_${qualifier.code}`, name: `${root.name}${qualifier.name}` };
}

/**
 * Builds a deterministic catalog with exactly `target` nodes.
 * Structure: 10 domains -> 8 categories each -> 12 tables each -> columns,
 * with per-table column counts balanced so the total is exact.
 */
export function generateCatalog(target: number = TARGET_NODE_COUNT, seed: number = 20261203): Catalog {
  const nodes: CatalogNode[] = [];
  const byId = new Map<string, number>();
  let counter = 0;

  const addNode = (
    name: string,
    code: string,
    type: NodeType,
    depth: number,
    parentId: string | null,
    path: string[]
  ): string => {
    const id = `n${counter++}`;
    const node: CatalogNode = {
      id,
      name,
      code,
      type,
      depth,
      parentId,
      path,
      searchText: `${name} ${code} ${path.join(' ')}`.toLowerCase()
    };
    byId.set(id, nodes.length);
    nodes.push(node);
    return id;
  };

  const tableCount = DOMAINS.length * DOMAINS[0].categories.length * TABLES_PER_CATEGORY;
  const skeletonCount = DOMAINS.length + DOMAINS.length * DOMAINS[0].categories.length + tableCount;
  const columnBudget = target - skeletonCount;
  if (columnBudget < tableCount * 20) {
    throw new Error(`target ${target} too small for the fixed catalog skeleton`);
  }

  // Deterministic raw counts 100..111, then balance to the exact budget.
  const counts = Array.from({ length: tableCount }, (_, t) => 100 + ((t * 37 + seed) % 12));
  const rawSum = counts.reduce((a, b) => a + b, 0);
  const shift = Math.floor((columnBudget - rawSum) / tableCount);
  for (let t = 0; t < tableCount; t += 1) counts[t] += shift;
  let remainder = columnBudget - counts.reduce((a, b) => a + b, 0);
  for (let t = 0; remainder > 0; t = (t + 1) % tableCount) {
    counts[t] += 1;
    remainder -= 1;
  }

  let tableOrdinal = 0;
  DOMAINS.forEach((domain, d) => {
    const domainId = addNode(domain.name, domain.code, 'domain', 0, null, []);
    domain.categories.forEach((categoryName, c) => {
      const categoryCode = `cat_${d}_${c}`;
      const categoryId = addNode(categoryName, categoryCode, 'category', 1, domainId, [domain.name]);
      for (let t = 0; t < TABLES_PER_CATEGORY; t += 1) {
        const suffix = TABLE_SUFFIXES[(t + c * 3) % TABLE_SUFFIXES.length];
        const tableName = `${categoryName}${suffix}`;
        const tableCode = `tbl_${d}${c}_${t}`;
        const tableId = addNode(tableName, tableCode, 'table', 2, categoryId, [domain.name, categoryName]);
        const columnCount = counts[tableOrdinal];
        for (let k = 0; k < columnCount; k += 1) {
          const spec = columnSpec(tableOrdinal, k);
          addNode(spec.name, `${tableCode}.${spec.code}`, 'column', 3, tableId, [
            domain.name,
            categoryName,
            tableName
          ]);
        }
        tableOrdinal += 1;
      }
    });
  });

  if (nodes.length !== target) {
    throw new Error(`catalog generation produced ${nodes.length} nodes, expected ${target}`);
  }
  return { nodes, byId, generatedAt: Date.now(), seed };
}
