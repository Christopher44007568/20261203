import type { FieldDef, Mapping, MergeStrategy } from './types';
import { createMappingId } from './engine';

/** 左侧：业务库来源字段（ODS 层，6 个业务域） */
export const SOURCE_FIELDS: FieldDef[] = [
  // ---- 订单域 order ----
  { id: 'src_order_id', name: 'order_id', label: '订单ID', type: 'string', category: 'order', categoryLabel: '订单域', required: true, description: '订单主键，全局唯一' },
  { id: 'src_order_no', name: 'order_no', label: '订单编号', type: 'string', category: 'order', categoryLabel: '订单域', required: true },
  { id: 'src_order_user_id', name: 'user_id', label: '下单用户ID', type: 'string', category: 'order', categoryLabel: '订单域', required: true },
  { id: 'src_order_status', name: 'order_status', label: '订单状态', type: 'enum', category: 'order', categoryLabel: '订单域', options: ['pending', 'paid', 'shipped', 'completed', 'cancelled'] },
  { id: 'src_order_amount', name: 'order_amount', label: '订单金额', type: 'decimal', category: 'order', categoryLabel: '订单域', description: '单位：元，含优惠前金额' },
  { id: 'src_order_quantity', name: 'order_quantity', label: '商品件数', type: 'integer', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_discount', name: 'discount_amount', label: '优惠金额', type: 'decimal', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_coupon', name: 'coupon_id', label: '优惠券ID', type: 'string', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_create_time', name: 'create_time', label: '下单时间', type: 'datetime', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_pay_time', name: 'pay_time', label: '支付时间', type: 'datetime', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_ship_time', name: 'ship_time', label: '发货时间', type: 'datetime', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_receiver', name: 'receiver_name', label: '收货人姓名', type: 'string', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_phone', name: 'receiver_phone', label: '收货人手机号', type: 'string', category: 'order', categoryLabel: '订单域', required: true },
  { id: 'src_order_address', name: 'receiver_address', label: '收货地址', type: 'text', category: 'order', categoryLabel: '订单域' },
  { id: 'src_order_remark', name: 'buyer_remark', label: '买家备注', type: 'text', category: 'order', categoryLabel: '订单域', description: '用户下单时填写的备注' },

  // ---- 用户域 user ----
  { id: 'src_user_uid', name: 'uid', label: '用户ID', type: 'string', category: 'user', categoryLabel: '用户域', required: true },
  { id: 'src_user_name', name: 'user_name', label: '用户姓名', type: 'string', category: 'user', categoryLabel: '用户域' },
  { id: 'src_user_nickname', name: 'nickname', label: '昵称', type: 'string', category: 'user', categoryLabel: '用户域' },
  { id: 'src_user_gender', name: 'gender', label: '性别', type: 'enum', category: 'user', categoryLabel: '用户域', options: ['M', 'F', 'U'] },
  { id: 'src_user_age', name: 'age', label: '年龄（登记文本）', type: 'string', category: 'user', categoryLabel: '用户域', description: '历史数据以文本登记，存在空值与区间写法' },
  { id: 'src_user_birthday', name: 'birthday', label: '出生日期', type: 'date', category: 'user', categoryLabel: '用户域' },
  { id: 'src_user_register_time', name: 'register_time', label: '注册时间', type: 'datetime', category: 'user', categoryLabel: '用户域' },
  { id: 'src_user_vip', name: 'vip_level', label: '会员等级', type: 'integer', category: 'user', categoryLabel: '用户域', options: ['0', '1', '2', '3', '4', '5'] },
  { id: 'src_user_verified', name: 'is_verified', label: '是否实名认证', type: 'boolean', category: 'user', categoryLabel: '用户域' },
  { id: 'src_user_email', name: 'email', label: '邮箱', type: 'string', category: 'user', categoryLabel: '用户域' },

  // ---- 商品域 product ----
  { id: 'src_product_sku', name: 'sku_id', label: 'SKU编号', type: 'string', category: 'product', categoryLabel: '商品域', required: true },
  { id: 'src_product_spu', name: 'spu_id', label: 'SPU编号', type: 'string', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_title', name: 'product_title', label: '商品标题', type: 'text', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_cat_id', name: 'category_id', label: '类目ID', type: 'string', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_cat_name', name: 'category_name', label: '类目名称', type: 'string', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_price', name: 'price', label: '销售价', type: 'decimal', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_stock', name: 'stock', label: '库存数量', type: 'integer', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_on_sale', name: 'is_on_sale', label: '是否在售', type: 'boolean', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_weight', name: 'weight_kg', label: '重量(kg)', type: 'decimal', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_image', name: 'image_url', label: '主图地址', type: 'string', category: 'product', categoryLabel: '商品域' },
  { id: 'src_product_tags', name: 'tags', label: '商品标签', type: 'json', category: 'product', categoryLabel: '商品域', description: 'JSON 数组，如 ["热销","新品"]' },

  // ---- 支付域 payment ----
  { id: 'src_pay_id', name: 'payment_id', label: '支付流水ID', type: 'string', category: 'payment', categoryLabel: '支付域', required: true },
  { id: 'src_pay_order_id', name: 'order_id', label: '关联订单ID', type: 'string', category: 'payment', categoryLabel: '支付域', required: true },
  { id: 'src_pay_channel', name: 'pay_channel', label: '支付渠道', type: 'enum', category: 'payment', categoryLabel: '支付域', options: ['alipay', 'wechat', 'unionpay', 'balance'] },
  { id: 'src_pay_amount', name: 'pay_amount', label: '实付金额', type: 'decimal', category: 'payment', categoryLabel: '支付域' },
  { id: 'src_pay_status', name: 'pay_status', label: '支付状态', type: 'enum', category: 'payment', categoryLabel: '支付域', options: ['success', 'failed', 'refunded'] },
  { id: 'src_pay_txn', name: 'transaction_no', label: '第三方交易号', type: 'string', category: 'payment', categoryLabel: '支付域' },
  { id: 'src_pay_time', name: 'paid_at', label: '支付完成时间', type: 'datetime', category: 'payment', categoryLabel: '支付域' },

  // ---- 物流域 logistics ----
  { id: 'src_log_id', name: 'logistics_id', label: '物流单ID', type: 'string', category: 'logistics', categoryLabel: '物流域', required: true },
  { id: 'src_log_order_id', name: 'order_id', label: '关联订单ID', type: 'string', category: 'logistics', categoryLabel: '物流域' },
  { id: 'src_log_carrier', name: 'carrier', label: '承运商', type: 'string', category: 'logistics', categoryLabel: '物流域' },
  { id: 'src_log_tracking', name: 'tracking_no', label: '运单号', type: 'string', category: 'logistics', categoryLabel: '物流域' },
  { id: 'src_log_city', name: 'ship_city', label: '发货城市', type: 'string', category: 'logistics', categoryLabel: '物流域' },
  { id: 'src_log_deliver_time', name: 'deliver_time', label: '签收时间', type: 'datetime', category: 'logistics', categoryLabel: '物流域' },
  { id: 'src_log_status', name: 'delivery_status', label: '物流状态', type: 'enum', category: 'logistics', categoryLabel: '物流域', options: ['created', 'shipped', 'in_transit', 'delivered', 'exception'] },

  // ---- 营销域 campaign ----
  { id: 'src_camp_id', name: 'campaign_id', label: '活动ID', type: 'string', category: 'campaign', categoryLabel: '营销域' },
  { id: 'src_camp_coupon_code', name: 'coupon_code', label: '优惠券码', type: 'string', category: 'campaign', categoryLabel: '营销域' },
  { id: 'src_camp_discount_rate', name: 'discount_rate', label: '折扣率', type: 'decimal', category: 'campaign', categoryLabel: '营销域', description: '0.85 表示八五折' },
  { id: 'src_camp_start', name: 'start_date', label: '活动开始日期', type: 'date', category: 'campaign', categoryLabel: '营销域' },
  { id: 'src_camp_end', name: 'end_date', label: '活动结束日期', type: 'date', category: 'campaign', categoryLabel: '营销域' },
  { id: 'src_camp_banner', name: 'banner_url', label: '活动横幅图', type: 'string', category: 'campaign', categoryLabel: '营销域' },
];

/** 右侧：目标数仓字段（DWD / DWS 层，6 张主题表） */
export const TARGET_FIELDS: FieldDef[] = [
  // ---- dwd_order_di 订单明细日表 ----
  { id: 'tgt_ord_id', name: 'order_id', label: '订单主键', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细', required: true },
  { id: 'tgt_ord_no', name: 'order_no', label: '订单编号', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_user_id', name: 'user_id', label: '下单用户ID', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_status', name: 'order_status_code', label: '订单状态码', type: 'enum', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细', options: ['pending', 'paid', 'shipped', 'completed', 'cancelled'] },
  { id: 'tgt_ord_amt', name: 'order_amt', label: '订单金额(元)', type: 'decimal', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_qty', name: 'order_qty', label: '订单件数', type: 'integer', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_discount_amt', name: 'discount_amt', label: '优惠金额(元)', type: 'decimal', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_coupon_id', name: 'coupon_id', label: '优惠券ID', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_create_time', name: 'order_create_time', label: '下单时间', type: 'datetime', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_create_date', name: 'order_create_date', label: '下单日期', type: 'date', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_pay_time', name: 'pay_time', label: '支付时间', type: 'datetime', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_ship_time', name: 'ship_time', label: '发货时间', type: 'datetime', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_receiver', name: 'receiver_name', label: '收货人姓名', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_mobile', name: 'receiver_mobile', label: '收货人手机号', type: 'string', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_addr', name: 'receiver_addr', label: '收货地址', type: 'text', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_remark', name: 'buyer_remark', label: '买家备注', type: 'text', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },
  { id: 'tgt_ord_etl_time', name: 'etl_time', label: 'ETL入库时间', type: 'datetime', category: 'dwd_order', categoryLabel: 'dwd_order 订单明细' },

  // ---- dwd_user_df 用户维表 ----
  { id: 'tgt_usr_id', name: 'user_id', label: '用户主键', type: 'string', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表', required: true },
  { id: 'tgt_usr_name', name: 'user_name', label: '用户姓名', type: 'string', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_nick', name: 'nick_name', label: '昵称', type: 'string', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_gender', name: 'gender_code', label: '性别编码', type: 'enum', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表', options: ['M', 'F', 'U'] },
  { id: 'tgt_usr_age', name: 'user_age', label: '年龄(数值)', type: 'integer', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_birthday', name: 'birthday', label: '出生日期', type: 'date', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_reg_time', name: 'register_time', label: '注册时间', type: 'datetime', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_vip', name: 'vip_level', label: '会员等级', type: 'integer', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_verified', name: 'verified_flag', label: '实名标记', type: 'boolean', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },
  { id: 'tgt_usr_email', name: 'email_addr', label: '邮箱地址', type: 'string', category: 'dwd_user', categoryLabel: 'dwd_user 用户维表' },

  // ---- dwd_product_df 商品维表 ----
  { id: 'tgt_prd_sku', name: 'sku_id', label: 'SKU主键', type: 'string', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表', required: true },
  { id: 'tgt_prd_spu', name: 'spu_id', label: 'SPU主键', type: 'string', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_title', name: 'product_name', label: '商品名称', type: 'text', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_cat_id', name: 'cat_id', label: '类目ID', type: 'string', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_cat_name', name: 'cat_name', label: '类目名称', type: 'string', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_price', name: 'sale_price', label: '销售价(元)', type: 'decimal', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_stock', name: 'stock_qty', label: '库存数量', type: 'integer', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_on_sale', name: 'on_sale_flag', label: '在售标记', type: 'boolean', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_weight', name: 'weight', label: '重量(kg)', type: 'decimal', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_image', name: 'pic_url', label: '主图URL', type: 'string', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_tags', name: 'tag_list', label: '标签数组', type: 'json', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },
  { id: 'tgt_prd_tag_text', name: 'tag_text', label: '标签文本拼接', type: 'text', category: 'dwd_product', categoryLabel: 'dwd_product 商品维表' },

  // ---- dwd_payment_di 支付流水日表 ----
  { id: 'tgt_pay_id', name: 'payment_id', label: '支付流水主键', type: 'string', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水', required: true },
  { id: 'tgt_pay_order_id', name: 'order_id', label: '订单ID', type: 'string', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水' },
  { id: 'tgt_pay_channel', name: 'pay_channel_code', label: '支付渠道码', type: 'enum', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水', options: ['alipay', 'wechat', 'unionpay', 'balance'] },
  { id: 'tgt_pay_amt', name: 'pay_amt', label: '实付金额(元)', type: 'decimal', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水' },
  { id: 'tgt_pay_status', name: 'pay_status_code', label: '支付状态码', type: 'enum', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水', options: ['success', 'failed', 'refunded'] },
  { id: 'tgt_pay_txn', name: 'txn_no', label: '交易流水号', type: 'string', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水' },
  { id: 'tgt_pay_time', name: 'pay_time', label: '支付完成时间', type: 'datetime', category: 'dwd_payment', categoryLabel: 'dwd_payment 支付流水' },

  // ---- dwd_logistics_di 物流明细日表 ----
  { id: 'tgt_log_id', name: 'logistics_id', label: '物流单主键', type: 'string', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细', required: true },
  { id: 'tgt_log_order_id', name: 'order_id', label: '订单ID', type: 'string', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细' },
  { id: 'tgt_log_carrier', name: 'carrier_name', label: '承运商名称', type: 'string', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细' },
  { id: 'tgt_log_tracking', name: 'tracking_num', label: '运单号', type: 'string', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细' },
  { id: 'tgt_log_city', name: 'ship_city_name', label: '发货城市', type: 'string', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细' },
  { id: 'tgt_log_deliver_time', name: 'deliver_time', label: '签收时间', type: 'datetime', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细' },
  { id: 'tgt_log_status', name: 'logistics_status_code', label: '物流状态码', type: 'enum', category: 'dwd_logistics', categoryLabel: 'dwd_logistics 物流明细', options: ['created', 'shipped', 'in_transit', 'delivered', 'exception'] },

  // ---- dws_campaign_di 营销活动日表 ----
  { id: 'tgt_camp_id', name: 'campaign_id', label: '活动主键', type: 'string', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
  { id: 'tgt_camp_code', name: 'coupon_code', label: '优惠券码', type: 'string', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
  { id: 'tgt_camp_rate', name: 'discount_ratio', label: '折扣比例', type: 'decimal', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
  { id: 'tgt_camp_start', name: 'activity_start_date', label: '活动开始日期', type: 'date', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
  { id: 'tgt_camp_end', name: 'activity_end_date', label: '活动结束日期', type: 'date', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
  { id: 'tgt_camp_banner', name: 'banner_pic', label: '横幅图URL', type: 'string', category: 'dws_campaign', categoryLabel: 'dws_campaign 营销活动' },
];

type SeedTuple = [sourceId: string, targetId: string, transform?: Mapping['transform']];

/** 预置映射：覆盖六域常规映射，并故意保留 3 处转换冲突 + 1 处多源汇聚 */
const SEED_TUPLES: SeedTuple[] = [
  // 订单域 -> dwd_order
  ['src_order_id', 'tgt_ord_id'],
  ['src_order_no', 'tgt_ord_no'],
  ['src_order_user_id', 'tgt_ord_user_id'],
  ['src_order_status', 'tgt_ord_status'],
  ['src_order_amount', 'tgt_ord_amt'],
  ['src_order_quantity', 'tgt_ord_qty'],
  ['src_order_discount', 'tgt_ord_discount_amt'],
  ['src_order_coupon', 'tgt_ord_coupon_id'],
  ['src_order_create_time', 'tgt_ord_create_time'],
  // 冲突 1：日期时间 -> 日期，丢失时分秒
  ['src_order_create_time', 'tgt_ord_create_date'],
  ['src_order_pay_time', 'tgt_ord_pay_time'],
  ['src_order_ship_time', 'tgt_ord_ship_time'],
  ['src_order_receiver', 'tgt_ord_receiver'],
  ['src_order_phone', 'tgt_ord_mobile'],
  ['src_order_address', 'tgt_ord_addr'],
  // 多源汇聚：订单金额 + 支付实付 -> 订单金额目标
  ['src_pay_amount', 'tgt_ord_amt'],

  // 用户域 -> dwd_user
  ['src_user_uid', 'tgt_usr_id'],
  ['src_user_name', 'tgt_usr_name'],
  ['src_user_nickname', 'tgt_usr_nick'],
  ['src_user_gender', 'tgt_usr_gender'],
  // 冲突 2：文本年龄 -> 整数年龄（需 toNumber）
  ['src_user_age', 'tgt_usr_age'],
  ['src_user_birthday', 'tgt_usr_birthday'],
  ['src_user_register_time', 'tgt_usr_reg_time'],
  ['src_user_vip', 'tgt_usr_vip'],
  ['src_user_verified', 'tgt_usr_verified'],
  ['src_user_email', 'tgt_usr_email'],

  // 商品域 -> dwd_product
  ['src_product_sku', 'tgt_prd_sku'],
  ['src_product_spu', 'tgt_prd_spu'],
  ['src_product_title', 'tgt_prd_title'],
  ['src_product_cat_id', 'tgt_prd_cat_id'],
  ['src_product_cat_name', 'tgt_prd_cat_name'],
  ['src_product_price', 'tgt_prd_price'],
  ['src_product_stock', 'tgt_prd_stock'],
  ['src_product_on_sale', 'tgt_prd_on_sale'],
  ['src_product_weight', 'tgt_prd_weight'],
  ['src_product_image', 'tgt_prd_image'],
  ['src_product_tags', 'tgt_prd_tags'],
  // 冲突 3：JSON -> 文本拼接字段（需 jsonStringify）
  ['src_product_tags', 'tgt_prd_tag_text'],

  // 支付域 -> dwd_payment
  ['src_pay_id', 'tgt_pay_id'],
  ['src_pay_order_id', 'tgt_pay_order_id'],
  ['src_pay_channel', 'tgt_pay_channel'],
  ['src_pay_amount', 'tgt_pay_amt'],
  ['src_pay_status', 'tgt_pay_status'],
  ['src_pay_txn', 'tgt_pay_txn'],
  ['src_pay_time', 'tgt_pay_time'],

  // 物流域 -> dwd_logistics
  ['src_log_id', 'tgt_log_id'],
  ['src_log_order_id', 'tgt_log_order_id'],
  ['src_log_carrier', 'tgt_log_carrier'],
  ['src_log_tracking', 'tgt_log_tracking'],
  ['src_log_city', 'tgt_log_city'],
  ['src_log_deliver_time', 'tgt_log_deliver_time'],
  ['src_log_status', 'tgt_log_status'],

  // 营销域 -> dws_campaign
  ['src_camp_id', 'tgt_camp_id'],
  ['src_camp_coupon_code', 'tgt_camp_code'],
  ['src_camp_discount_rate', 'tgt_camp_rate'],
  ['src_camp_start', 'tgt_camp_start'],
  ['src_camp_end', 'tgt_camp_end'],
  ['src_camp_banner', 'tgt_camp_banner'],
];

/** 构建预置映射（固定 id 前缀，便于测试与持久化版本判断） */
export function buildSeedMappings(now = 1_733_200_000_000): Mapping[] {
  return SEED_TUPLES.map(([sourceId, targetId, transform], index) => ({
    id: `seed_map_${String(index + 1).padStart(3, '0')}`,
    sourceId,
    targetId,
    transform: transform ?? 'auto',
    createdAt: now + index,
  }));
}

export const SEED_MERGE_STRATEGIES: Record<string, MergeStrategy> = {
  tgt_ord_amt: 'coalesce',
};

/** 供 UI 使用的分类选项（按出现顺序去重） */
export function categoryOptions(fields: FieldDef[]): { id: string; label: string }[] {
  const seen = new Map<string, string>();
  for (const field of fields) {
    if (!seen.has(field.category)) seen.set(field.category, field.categoryLabel);
  }
  return [...seen.entries()].map(([id, label]) => ({ id, label }));
}

export { createMappingId };
