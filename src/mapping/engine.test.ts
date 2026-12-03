import { describe, expect, it } from 'vitest';
import {
  assessConversion,
  computeStats,
  filterFields,
  transformApplies,
} from './engine';
import { SOURCE_FIELDS, TARGET_FIELDS, buildSeedMappings } from './dataset';
import { EMPTY_FILTER } from './types';
import { initialMappingState, reducer } from './store';

const sourceById = new Map(SOURCE_FIELDS.map((f) => [f.id, f]));
const targetById = new Map(TARGET_FIELDS.map((f) => [f.id, f]));

describe('转换冲突判定', () => {
  it('同类型直接映射为 ok', () => {
    const result = assessConversion(sourceById.get('src_order_amount'), targetById.get('tgt_ord_amt'), 'auto');
    expect(result.level).toBe('ok');
  });

  it('文本年龄 -> 整数年龄在 auto 下报转换冲突并推荐 toNumber', () => {
    const result = assessConversion(sourceById.get('src_user_age'), targetById.get('tgt_usr_age'), 'auto');
    expect(result.level).toBe('warn');
    expect(result.code).toBe('TEXT_TO_NUMBER');
    expect(result.suggestedTransform).toBe('toNumber');
    expect(result.title).toContain('冲突');
  });

  it('显式选择 toNumber 后冲突解除', () => {
    const result = assessConversion(sourceById.get('src_user_age'), targetById.get('tgt_usr_age'), 'toNumber');
    expect(result.level).toBe('ok');
    expect(result.code).toBe('TRANSFORM_RESOLVED');
  });

  it('datetime -> date 提示截断冲突，dateFormat 可解决', () => {
    const direct = assessConversion(sourceById.get('src_order_create_time'), targetById.get('tgt_ord_create_date'), 'auto');
    expect(direct.level).toBe('warn');
    expect(direct.suggestedTransform).toBe('dateFormat');
    expect(
      assessConversion(sourceById.get('src_order_create_time'), targetById.get('tgt_ord_create_date'), 'dateFormat').level,
    ).toBe('ok');
  });

  it('JSON -> 标量为硬冲突，且没有可用的标量转换', () => {
    const result = assessConversion(sourceById.get('src_product_tags'), targetById.get('tgt_usr_age'), 'auto');
    expect(result.level).toBe('error');
    expect(result.code).toBe('JSON_TO_SCALAR');
    expect(transformApplies('toNumber', sourceById.get('src_product_tags')!, targetById.get('tgt_usr_age')!)).toBe(false);
  });

  it('JSON -> 文本需 jsonStringify', () => {
    expect(
      assessConversion(sourceById.get('src_product_tags'), targetById.get('tgt_prd_tag_text'), 'auto').code,
    ).toBe('JSON_TO_TEXT');
    expect(
      assessConversion(sourceById.get('src_product_tags'), targetById.get('tgt_prd_tag_text'), 'jsonStringify').level,
    ).toBe('ok');
  });

  it('不适用的显式转换不能消除冲突', () => {
    const result = assessConversion(sourceById.get('src_user_age'), targetById.get('tgt_usr_age'), 'trim');
    expect(result.level).toBe('warn');
  });
});

describe('预置数据与统计', () => {
  const mappings = buildSeedMappings();
  const allVisible = filterFields(SOURCE_FIELDS, TARGET_FIELDS, mappings, EMPTY_FILTER);
  const stats = computeStats(mappings, SOURCE_FIELDS, TARGET_FIELDS, allVisible.sourceIds, allVisible.targetIds);

  it('预置 58 条映射、3 处冲突、1 个多源目标', () => {
    expect(mappings).toHaveLength(58);
    expect(stats.totalMappings).toBe(58);
    expect(stats.conflictCount).toBe(3);
    expect(stats.warnCount).toBe(3);
    expect(stats.errorCount).toBe(0);
    expect(stats.multiSourceTargetCount).toBe(1);
    expect(stats.fanOut.get('tgt_ord_amt')).toBe(2);
    expect(stats.visibleMappingCount).toBe(58);
    expect(stats.hiddenMappingCount).toBe(0);
  });

  it('每个映射的端点字段都存在', () => {
    for (const m of mappings) {
      expect(sourceById.has(m.sourceId)).toBe(true);
      expect(targetById.has(m.targetId)).toBe(true);
    }
  });
});

describe('筛选保持映射并可统计', () => {
  const mappings = buildSeedMappings();

  it('按来源分类筛选后，被隐藏的映射仍保留且计入统计', () => {
    const filtered = filterFields(SOURCE_FIELDS, TARGET_FIELDS, mappings, {
      ...EMPTY_FILTER,
      sourceCategory: 'user',
    });
    expect(filtered.sourceIds.size).toBe(10);
    expect(filtered.targetIds.size).toBe(TARGET_FIELDS.length);

    const stats = computeStats(mappings, SOURCE_FIELDS, TARGET_FIELDS, filtered.sourceIds, filtered.targetIds);
    expect(stats.totalMappings).toBe(58);
    expect(stats.visibleMappingCount).toBe(10);
    expect(stats.hiddenMappingCount).toBe(48);
    // 冲突统计跨筛选仍然完整：年龄冲突的来源被隐藏，但冲突仍被计数
    expect(stats.conflictCount).toBe(3);
    expect(stats.conflictMappings.some((c) => c.mapping.sourceId === 'src_user_age')).toBe(true);
  });

  it('关键字筛选隐藏冲突端点时，冲突依旧可统计', () => {
    const filtered = filterFields(SOURCE_FIELDS, TARGET_FIELDS, mappings, {
      ...EMPTY_FILTER,
      sourceCategory: 'order',
      targetCategory: 'dwd_user',
    });
    const stats = computeStats(mappings, SOURCE_FIELDS, TARGET_FIELDS, filtered.sourceIds, filtered.targetIds);
    // 年龄冲突两端都被隐藏（来源非 order、目标非 dwd_user 时相反；此处目标限定 dwd_user 而来源限定 order，
    // 没有任何一条映射能两端同时可见）
    expect(stats.visibleMappingCount).toBe(0);
    expect(stats.hiddenMappingCount).toBe(58);
    expect(stats.conflictCount).toBe(3);
  });

  it('mappedOnly / conflictOnly 只收敛可见字段，不删除映射', () => {
    const conflictFiltered = filterFields(SOURCE_FIELDS, TARGET_FIELDS, mappings, {
      ...EMPTY_FILTER,
      conflictOnly: true,
    });
    // 3 条冲突映射涉及 4 个来源端点与 3 个目标端点（create_time 出现两次）
    expect(conflictFiltered.sourceIds.has('src_user_age')).toBe(true);
    expect(conflictFiltered.targetIds.has('tgt_usr_age')).toBe(true);
    expect(conflictFiltered.targetIds.has('tgt_ord_create_date')).toBe(true);
    expect(conflictFiltered.targetIds.has('tgt_prd_tag_text')).toBe(true);

    const stats = computeStats(mappings, SOURCE_FIELDS, TARGET_FIELDS, conflictFiltered.sourceIds, conflictFiltered.targetIds);
    expect(stats.totalMappings).toBe(58);
    expect(stats.conflictCount).toBe(3);
  });
});

describe('映射 reducer', () => {
  it('创建映射允许同一目标多来源，重复对不新增', () => {
    let state = initialMappingState();
    const before = state.mappings.length;
    state = reducer(state, { type: 'create', sourceId: 'src_order_remark', targetId: 'tgt_ord_remark' });
    expect(state.mappings).toHaveLength(before + 1);
    state = reducer(state, { type: 'create', sourceId: 'src_order_remark', targetId: 'tgt_ord_remark' });
    expect(state.mappings).toHaveLength(before + 1);
  });

  it('为已有多源目标再添加来源后 fanOut 增加', () => {
    let state = initialMappingState();
    state = reducer(state, { type: 'create', sourceId: 'src_order_receiver', targetId: 'tgt_ord_amt' });
    const visible = filterFields(SOURCE_FIELDS, TARGET_FIELDS, state.mappings, EMPTY_FILTER);
    const stats = computeStats(state.mappings, SOURCE_FIELDS, TARGET_FIELDS, visible.sourceIds, visible.targetIds);
    expect(stats.fanOut.get('tgt_ord_amt')).toBe(3);
    expect(stats.multiSourceTargetCount).toBe(1);
  });

  it('设置转换规则可把冲突映射变为 ok，并可删除映射', () => {
    let state = initialMappingState();
    const conflict = state.mappings.find((m) => m.sourceId === 'src_user_age' && m.targetId === 'tgt_usr_age')!;
    state = reducer(state, { type: 'setTransform', mappingId: conflict.id, transform: 'toNumber' });
    const visible = filterFields(SOURCE_FIELDS, TARGET_FIELDS, state.mappings, EMPTY_FILTER);
    let stats = computeStats(state.mappings, SOURCE_FIELDS, TARGET_FIELDS, visible.sourceIds, visible.targetIds);
    expect(stats.conflictCount).toBe(2);

    state = reducer(state, { type: 'remove', mappingId: conflict.id });
    stats = computeStats(state.mappings, SOURCE_FIELDS, TARGET_FIELDS, visible.sourceIds, visible.targetIds);
    expect(stats.totalMappings).toBe(57);
    expect(stats.conflictCount).toBe(2);
  });

  it('重置恢复预置数据', () => {
    let state = reducer(initialMappingState(), { type: 'remove', mappingId: 'seed_map_001' });
    expect(state.mappings).toHaveLength(57);
    state = reducer(state, { type: 'reset' });
    expect(state.mappings).toHaveLength(58);
  });
});
