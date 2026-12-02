import type { DiffDataset } from './types';

/**
 * 内置演示数据：客户订单表的两个快照。
 * A = 2026-11-30 旧版本，B = 2026-12-03 新版本。
 *
 * 覆盖：
 * - 新增 3 行（仅 B 存在，SO-2026-013/014/015）
 * - 删除 2 行（仅 A 存在，SO-2026-011/012）
 * - 冲突/修改 8 行（双方共有且字段不一致：001-005、007、008、010）
 * - 一致 2 行（006、009，用于上下文与“显示相同行”）
 */
export const orderDataset: DiffDataset = {
  idColumn: 'id',
  columns: [
    { key: 'id', label: '订单编号', type: 'text', id: true, width: 158, hint: '标识列（主键），用于匹配两个版本的同一行' },
    { key: 'customer', label: '客户名称', type: 'text', width: 190 },
    { key: 'region', label: '区域', type: 'select', width: 92 },
    { key: 'product', label: '产品', type: 'text', width: 170 },
    { key: 'amount', label: '订单金额', type: 'number', width: 128 },
    { key: 'quantity', label: '数量', type: 'number', width: 80 },
    { key: 'status', label: '订单状态', type: 'select', width: 104 },
    { key: 'owner', label: '负责人', type: 'text', width: 96 },
    { key: 'updatedAt', label: '更新时间', type: 'date', width: 118 },
  ],
  versionA: {
    id: 'A',
    label: '版本 A · 11-30 快照',
    snapshotAt: '2026-11-30 08:00',
    rows: [
      { id: 'SO-2026-001', customer: '杭州云栖科技有限公司', region: '华东', product: '企业版年度订阅', amount: 128000, quantity: 1, status: '已完成', owner: '林晓', updatedAt: '2026-11-12' },
      { id: 'SO-2026-002', customer: '北京北辰实业集团', region: '华北', product: '专业实施服务包', amount: 46000, quantity: 3, status: '已发货', owner: '赵磊', updatedAt: '2026-11-18' },
      { id: 'SO-2026-003', customer: '深圳前海物流有限公司', region: '华南', product: '标准版订阅(年)', amount: 24000, quantity: 2, status: '已付款', owner: '陈静', updatedAt: '2026-11-20' },
      { id: 'SO-2026-004', customer: '成都天府软件园区', region: '西南', product: '企业版年度订阅', amount: 96000, quantity: 1, status: '待付款', owner: '王强', updatedAt: '2026-11-22' },
      { id: 'SO-2026-005', customer: '上海浦江金融服务', region: '华东', product: '安全审计服务', amount: 210000, quantity: 1, status: '已发货', owner: '林晓', updatedAt: '2026-11-25' },
      { id: 'SO-2026-006', customer: '广州珠江贸易公司', region: '华南', product: '标准版订阅(年)', amount: 18000, quantity: 1, status: '已完成', owner: '陈静', updatedAt: '2026-11-26' },
      { id: 'SO-2026-007', customer: '南京金陵智能制造', region: '华东', product: '边缘硬件网关', amount: 75000, quantity: 5, status: '已付款', owner: '周敏', updatedAt: '2026-11-27' },
      { id: 'SO-2026-008', customer: '武汉光谷生物科技', region: '华中', product: '数据分析平台', amount: 158000, quantity: 2, status: '待付款', owner: '赵磊', updatedAt: '2026-11-28' },
      { id: 'SO-2026-009', customer: '西安丝路能源集团', region: '西北', product: '专业实施服务包', amount: 33000, quantity: 2, status: '已完成', owner: '王强', updatedAt: '2026-11-29' },
      { id: 'SO-2026-010', customer: '杭州西湖文旅集团', region: '华东', product: '标准版订阅(年)', amount: 12000, quantity: 1, status: '已取消', owner: '林晓', updatedAt: '2026-11-29' },
      { id: 'SO-2026-011', customer: '天津港保税区贸易', region: '华北', product: '边缘硬件网关', amount: 54000, quantity: 2, status: '已取消', owner: '赵磊', updatedAt: '2026-11-15' },
      { id: 'SO-2026-012', customer: '重庆山城电商有限公司', region: '西南', product: '标准版订阅(年)', amount: 9800, quantity: 1, status: '已完成', owner: '王强', updatedAt: '2026-11-10' },
    ],
  },
  versionB: {
    id: 'B',
    label: '版本 B · 12-03 快照',
    snapshotAt: '2026-12-03 09:30',
    rows: [
      { id: 'SO-2026-001', customer: '杭州云栖科技有限公司', region: '华东', product: '企业版年度订阅', amount: 138000, quantity: 1, status: '已完成', owner: '林晓', updatedAt: '2026-12-01' },
      { id: 'SO-2026-002', customer: '北京北辰实业集团', region: '华北', product: '专业实施服务包', amount: 46000, quantity: 3, status: '已完成', owner: '赵磊', updatedAt: '2026-12-02' },
      { id: 'SO-2026-003', customer: '深圳前海物流有限公司', region: '华南', product: '标准版订阅(年)', amount: 48000, quantity: 4, status: '已付款', owner: '周敏', updatedAt: '2026-12-02' },
      { id: 'SO-2026-004', customer: '成都天府软件园区', region: '西南', product: '企业版年度订阅', amount: 96000, quantity: 1, status: '已取消', owner: '王强', updatedAt: '2026-12-01' },
      { id: 'SO-2026-005', customer: '上海浦江金融服务', region: '华东', product: '安全审计服务', amount: 210000, quantity: 1, status: '已发货', owner: '孙悦', updatedAt: '2026-12-02' },
      { id: 'SO-2026-006', customer: '广州珠江贸易公司', region: '华南', product: '标准版订阅(年)', amount: 18000, quantity: 1, status: '已完成', owner: '陈静', updatedAt: '2026-11-26' },
      { id: 'SO-2026-007', customer: '南京金陵智能制造', region: '华东', product: '边缘硬件网关', amount: 72500, quantity: 5, status: '已发货', owner: '周敏', updatedAt: '2026-12-01' },
      { id: 'SO-2026-008', customer: '武汉光谷生物科技股份有限公司', region: '华中', product: '数据分析平台', amount: 158000, quantity: 2, status: '待付款', owner: '赵磊', updatedAt: '2026-12-03' },
      { id: 'SO-2026-009', customer: '西安丝路能源集团', region: '西北', product: '专业实施服务包', amount: 33000, quantity: 2, status: '已完成', owner: '王强', updatedAt: '2026-11-29' },
      { id: 'SO-2026-010', customer: '杭州西湖文旅集团', region: '华东', product: '标准版订阅(年)', amount: 12000, quantity: 1, status: '已取消', owner: '林晓', updatedAt: '2026-12-02' },
      { id: 'SO-2026-013', customer: '苏州工业园智造中心', region: '华东', product: '企业版年度订阅', amount: 112000, quantity: 1, status: '待付款', owner: '周敏', updatedAt: '2026-12-01' },
      { id: 'SO-2026-014', customer: '厦门鹭岛科技有限公司', region: '华南', product: '数据分析平台', amount: 88000, quantity: 1, status: '已付款', owner: '陈静', updatedAt: '2026-12-02' },
      { id: 'SO-2026-015', customer: '青岛海港物流集团', region: '华东', product: '边缘硬件网关', amount: 61000, quantity: 3, status: '待付款', owner: '孙悦', updatedAt: '2026-12-03' },
    ],
  },
};
