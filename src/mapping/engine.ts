import type {
  ConversionAssessment,
  FieldDef,
  FieldFilter,
  FieldType,
  Mapping,
  MergeStrategy,
  TransformId,
  TransformOption,
} from './types';

export const TYPE_LABEL: Record<FieldType, string> = {
  string: '文本',
  text: '长文本',
  integer: '整数',
  decimal: '小数',
  boolean: '布尔',
  date: '日期',
  datetime: '日期时间',
  json: 'JSON',
  enum: '枚举',
};

export const TYPE_COLOR: Record<FieldType, string> = {
  string: '#64748b',
  text: '#64748b',
  integer: '#0369a1',
  decimal: '#0e7490',
  boolean: '#7c3aed',
  date: '#b45309',
  datetime: '#b45309',
  json: '#be185d',
  enum: '#15803d',
};

export const TRANSFORM_LABEL: Record<TransformId, string> = {
  auto: '自动判定',
  direct: '直接映射',
  trim: '去除首尾空格',
  toNumber: '转为数值',
  toString: '转为文本',
  toBoolean: '转为布尔',
  dateFormat: '日期格式化',
  enumMap: '枚举字典映射',
  jsonStringify: 'JSON 序列化',
  coalesce: '取首个非空',
  first: '取第一个来源',
  last: '取最后一个来源',
  concat: '拼接所有来源',
};

export const MERGE_LABEL: Record<MergeStrategy, string> = {
  coalesce: '取首个非空值',
  first: '始终取第一个来源',
  last: '始终取最后一个来源',
  concat: '按顺序拼接',
};

interface DirectRule {
  level: ConversionAssessment['level'];
  code: string;
  title: string;
  message: string;
  suggest?: TransformId;
}

const ok = (message = '类型一致，可直接映射'): DirectRule => ({
  level: 'ok',
  code: 'TYPE_COMPATIBLE',
  title: '可直接映射',
  message,
});

const isNumeric = (t: FieldType) => t === 'integer' || t === 'decimal';
const isTextual = (t: FieldType) => t === 'string' || t === 'text' || t === 'enum';
const isTemporal = (t: FieldType) => t === 'date' || t === 'datetime';

/** 不考虑显式转换时，源类型 -> 目标类型的直接兼容性规则 */
function directRule(source: FieldDef, target: FieldDef): DirectRule {
  const a = source.type;
  const b = target.type;
  if (a === b) return ok();

  // 安全的宽化 / 规范化转换
  if (isNumeric(a) && isTextual(b))
    return ok('数值写入文本字段，系统将按标准格式输出');
  if (a === 'integer' && b === 'decimal') return ok('整数可安全宽化为小数');
  if (a === 'date' && b === 'datetime') return ok('日期可补全为日期时间（00:00:00）');
  if (a === 'boolean' && isTextual(b)) return ok('布尔值将输出为 true / false 文本');
  if (a === 'json' && b === 'json') return ok();
  if (a === 'datetime' && b === 'date')
    return {
      level: 'warn',
      code: 'DATETIME_TO_DATE',
      title: '转换冲突',
      message: '日期时间写入日期字段会丢失时分秒，需确认截断规则',
      suggest: 'dateFormat',
    };

  // 文本系 -> 数值
  if (isTextual(a) && isNumeric(b))
    return {
      level: 'warn',
      code: 'TEXT_TO_NUMBER',
      title: '转换冲突',
      message: `「${source.label}」是${TYPE_LABEL[a]}，目标「${target.label}」是${TYPE_LABEL[b]}；非数字内容会导致转换失败`,
      suggest: 'toNumber',
    };
  if (isNumeric(a) && b === 'boolean')
    return {
      level: 'warn',
      code: 'NUMBER_TO_BOOLEAN',
      title: '转换冲突',
      message: '数值转布尔语义不明确（通常 0=false、非 0=true），需显式转换规则',
      suggest: 'toBoolean',
    };
  if (a === 'boolean' && isNumeric(b))
    return {
      level: 'warn',
      code: 'BOOLEAN_TO_NUMBER',
      title: '转换冲突',
      message: '布尔转数值将得到 0 / 1，需确认口径',
      suggest: 'toNumber',
    };
  if (isTextual(a) && b === 'boolean')
    return {
      level: 'warn',
      code: 'TEXT_TO_BOOLEAN',
      title: '转换冲突',
      message: '文本转布尔需要约定取值词典（如 true/1/是 → true）',
      suggest: 'toBoolean',
    };

  // 时间相关
  if (isTemporal(a) && isTextual(b))
    return {
      level: 'warn',
      code: 'DATE_TO_TEXT',
      title: '转换冲突',
      message: '日期写入文本字段需指定输出格式（如 YYYY-MM-DD）',
      suggest: 'dateFormat',
    };
  if (isTextual(a) && isTemporal(b))
    return {
      level: 'warn',
      code: 'TEXT_TO_DATE',
      title: '转换冲突',
      message: '文本写入日期字段需匹配解析格式，非法日期将导致失败',
      suggest: 'dateFormat',
    };
  if (isTemporal(a) && isNumeric(b))
    return {
      level: 'warn',
      code: 'DATE_TO_TIMESTAMP',
      title: '转换冲突',
      message: '日期转数值通常表示时间戳，需确认秒 / 毫秒口径',
      suggest: 'toNumber',
    };
  if (isNumeric(a) && isTemporal(b))
    return {
      level: 'warn',
      code: 'NUMBER_TO_DATE',
      title: '转换冲突',
      message: '数值转日期按时间戳解析，需确认单位（秒 / 毫秒）',
      suggest: 'dateFormat',
    };

  // JSON / 枚举
  if (a === 'json' && isTextual(b))
    return {
      level: 'warn',
      code: 'JSON_TO_TEXT',
      title: '转换冲突',
      message: 'JSON 对象写入文本字段需序列化为字符串',
      suggest: 'jsonStringify',
    };
  if (isTextual(a) && b === 'json')
    return {
      level: 'warn',
      code: 'TEXT_TO_JSON',
      title: '转换冲突',
      message: '文本写入 JSON 字段需是合法 JSON，否则解析失败',
      suggest: 'jsonStringify',
    };
  if (a === 'json' && (isNumeric(b) || b === 'boolean' || isTemporal(b) || b === 'enum'))
    return {
      level: 'error',
      code: 'JSON_TO_SCALAR',
      title: '硬转换冲突',
      message: 'JSON 结构无法直接映射为标量字段，需先抽取具体属性',
    };
  if (a === 'enum' && isNumeric(b))
    return {
      level: 'warn',
      code: 'ENUM_TO_NUMBER',
      title: '转换冲突',
      message: '枚举值转数值需要字典映射',
      suggest: 'enumMap',
    };
  if (isNumeric(a) && b === 'enum')
    return {
      level: 'warn',
      code: 'NUMBER_TO_ENUM',
      title: '转换冲突',
      message: '数值写入枚举字段需要枚举字典映射',
      suggest: 'enumMap',
    };
  if (isTextual(a) && b === 'enum')
    return {
      level: 'warn',
      code: 'TEXT_TO_ENUM',
      title: '转换冲突',
      message: '文本写入枚举字段需与枚举取值一一对应，否则落入异常值',
      suggest: 'enumMap',
    };
  if (a === 'boolean' && isTemporal(b))
    return {
      level: 'error',
      code: 'BOOLEAN_TO_DATE',
      title: '硬转换冲突',
      message: '布尔值无法转换为日期 / 日期时间',
    };

  return {
    level: 'warn',
    code: 'TYPE_MISMATCH',
    title: '转换冲突',
    message: `「${source.label}」(${TYPE_LABEL[a]}) 与「${target.label}」(${TYPE_LABEL[b]}) 类型不兼容，需要显式转换`,
  };
}

/** 某个显式转换规则能否桥接这对字段类型 */
export function transformApplies(transform: TransformId, source: FieldDef, target: FieldDef): boolean {
  const a = source.type;
  const b = target.type;
  switch (transform) {
    case 'direct':
    case 'auto':
      return true;
    case 'trim':
      return isTextual(a) && isTextual(b);
    case 'toNumber':
      return isNumeric(b) && (isTextual(a) || a === 'boolean' || isTemporal(a));
    case 'toString':
      return isTextual(b) && a !== 'json';
    case 'toBoolean':
      return b === 'boolean' && (isTextual(a) || isNumeric(a) || a === 'boolean');
    case 'dateFormat':
      return isTemporal(b) || isTemporal(a) || (isTextual(a) && isTemporal(b)) || (isNumeric(a) && isTemporal(b));
    case 'enumMap':
      return b === 'enum' || a === 'enum';
    case 'jsonStringify':
      return (a === 'json' && isTextual(b)) || (isTextual(a) && b === 'json');
    default:
      // 合并策略不属于类型转换
      return false;
  }
}

function buildOptions(source: FieldDef, target: FieldDef): TransformOption[] {
  const candidates: TransformId[] = [
    'auto',
    'direct',
    'trim',
    'toNumber',
    'toString',
    'toBoolean',
    'dateFormat',
    'enumMap',
    'jsonStringify',
  ];
  return candidates.map((id) => ({
    id,
    label: TRANSFORM_LABEL[id],
    applicable: transformApplies(id, source, target),
  }));
}

/** 评估一条映射的转换冲突状态 */
export function assessConversion(
  source: FieldDef | undefined,
  target: FieldDef | undefined,
  transform: TransformId,
): ConversionAssessment {
  const options = source && target ? buildOptions(source, target) : [];
  if (!source || !target) {
    return {
      level: 'error',
      code: 'FIELD_MISSING',
      title: '字段缺失',
      message: '映射引用的字段已不存在',
      availableTransforms: options,
    };
  }

  const rule = directRule(source, target);

  if (transform !== 'auto' && transform !== 'direct') {
    const applies = transformApplies(transform, source, target);
    if (applies) {
      return {
        level: 'ok',
        code: 'TRANSFORM_RESOLVED',
        title: '转换已配置',
        message: `已应用「${TRANSFORM_LABEL[transform]}」，类型转换冲突已解除`,
        availableTransforms: options,
      };
    }
    return {
      ...rule,
      suggestedTransform: rule.suggest,
      message: `${rule.message}；所选「${TRANSFORM_LABEL[transform]}」不适用于该字段对`,
      availableTransforms: options,
    };
  }

  return {
    level: rule.level,
    code: rule.code,
    title: rule.title,
    message: rule.message,
    suggestedTransform: rule.suggest,
    availableTransforms: options,
  };
}

export interface EvaluatedMapping {
  mapping: Mapping;
  source?: FieldDef;
  target?: FieldDef;
  assessment: ConversionAssessment;
}

export function evaluateMapping(
  mapping: Mapping,
  sourcesById: Map<string, FieldDef>,
  targetsById: Map<string, FieldDef>,
): EvaluatedMapping {
  const source = sourcesById.get(mapping.sourceId);
  const target = targetsById.get(mapping.targetId);
  return {
    mapping,
    source,
    target,
    assessment: assessConversion(source, target, mapping.transform),
  };
}

export function isConflict(evaluated: EvaluatedMapping): boolean {
  return evaluated.assessment.level !== 'ok';
}

export interface MappingStats {
  totalMappings: number;
  mappedSourceCount: number;
  mappedTargetCount: number;
  /** 目标字段 -> 来源数量（多源汇聚） */
  fanOut: Map<string, number>;
  multiSourceTargetCount: number;
  conflictCount: number;
  warnCount: number;
  errorCount: number;
  /** 两端字段在当前筛选下均可见的映射数 */
  visibleMappingCount: number;
  /** 至少一端被筛选隐藏的映射数（仍然保留） */
  hiddenMappingCount: number;
  /** 参与冲突的映射（不受筛选影响，全部统计） */
  conflictMappings: EvaluatedMapping[];
  evaluated: EvaluatedMapping[];
}

export function computeStats(
  mappings: Mapping[],
  sources: FieldDef[],
  targets: FieldDef[],
  visibleSourceIds: Set<string>,
  visibleTargetIds: Set<string>,
): MappingStats {
  const sourcesById = new Map(sources.map((f) => [f.id, f]));
  const targetsById = new Map(targets.map((f) => [f.id, f]));
  const evaluated = mappings.map((m) => evaluateMapping(m, sourcesById, targetsById));

  const mappedSources = new Set<string>();
  const mappedTargets = new Set<string>();
  const fanOut = new Map<string, number>();
  let conflictCount = 0;
  let warnCount = 0;
  let errorCount = 0;
  let visibleMappingCount = 0;
  const conflictMappings: EvaluatedMapping[] = [];

  for (const item of evaluated) {
    mappedSources.add(item.mapping.sourceId);
    mappedTargets.add(item.mapping.targetId);
    fanOut.set(item.mapping.targetId, (fanOut.get(item.mapping.targetId) ?? 0) + 1);
    if (isConflict(item)) {
      conflictCount += 1;
      if (item.assessment.level === 'error') errorCount += 1;
      else warnCount += 1;
      conflictMappings.push(item);
    }
    if (
      visibleSourceIds.has(item.mapping.sourceId) &&
      visibleTargetIds.has(item.mapping.targetId)
    ) {
      visibleMappingCount += 1;
    }
  }

  const hiddenMappingCount = mappings.length - visibleMappingCount;
  const multiSourceTargetCount = [...fanOut.values()].filter((n) => n >= 2).length;

  return {
    totalMappings: mappings.length,
    mappedSourceCount: mappedSources.size,
    mappedTargetCount: mappedTargets.size,
    fanOut,
    multiSourceTargetCount,
    conflictCount,
    warnCount,
    errorCount,
    visibleMappingCount,
    hiddenMappingCount,
    conflictMappings,
    evaluated,
  };
}

function matchKeyword(field: FieldDef, keyword: string): boolean {
  const kw = keyword.trim().toLowerCase();
  if (!kw) return true;
  return (
    field.name.toLowerCase().includes(kw) ||
    field.label.toLowerCase().includes(kw) ||
    field.categoryLabel.toLowerCase().includes(kw) ||
    (field.description ?? '').toLowerCase().includes(kw) ||
    (field.options ?? []).some((o) => o.toLowerCase().includes(kw))
  );
}

export interface VisibleFields {
  sourceIds: Set<string>;
  targetIds: Set<string>;
}

/**
 * 按筛选条件派生可见字段集合。
 * 注意：筛选只影响展示，绝不删除 mappings；被隐藏的映射仍在统计中。
 */
export function filterFields(
  sources: FieldDef[],
  targets: FieldDef[],
  mappings: Mapping[],
  filter: FieldFilter,
): VisibleFields {
  const mappedSourceIds = new Set(mappings.map((m) => m.sourceId));
  const mappedTargetIds = new Set(mappings.map((m) => m.targetId));

  // 冲突字段集合需要基于完整映射评估，避免筛选后冲突判定丢失
  const sourceById = new Map(sources.map((f) => [f.id, f]));
  const targetById = new Map(targets.map((f) => [f.id, f]));
  const conflictSourceIds = new Set<string>();
  const conflictTargetIds = new Set<string>();
  for (const m of mappings) {
    const assessment = assessConversion(sourceById.get(m.sourceId), targetById.get(m.targetId), m.transform);
    if (assessment.level !== 'ok') {
      conflictSourceIds.add(m.sourceId);
      conflictTargetIds.add(m.targetId);
    }
  }

  const sourceIds = new Set<string>();
  for (const field of sources) {
    if (filter.sourceCategory !== 'all' && field.category !== filter.sourceCategory) continue;
    if (!matchKeyword(field, filter.keyword)) continue;
    if (filter.mappedOnly && !mappedSourceIds.has(field.id)) continue;
    if (filter.conflictOnly && !conflictSourceIds.has(field.id)) continue;
    sourceIds.add(field.id);
  }

  const targetIds = new Set<string>();
  for (const field of targets) {
    if (filter.targetCategory !== 'all' && field.category !== filter.targetCategory) continue;
    if (!matchKeyword(field, filter.keyword)) continue;
    if (filter.mappedOnly && !mappedTargetIds.has(field.id)) continue;
    if (filter.conflictOnly && !conflictTargetIds.has(field.id)) continue;
    targetIds.add(field.id);
  }

  return { sourceIds, targetIds };
}

export function filterActiveCount(filter: FieldFilter): number {
  let count = 0;
  if (filter.keyword.trim()) count += 1;
  if (filter.sourceCategory !== 'all') count += 1;
  if (filter.targetCategory !== 'all') count += 1;
  if (filter.mappedOnly) count += 1;
  if (filter.conflictOnly) count += 1;
  return count;
}

let idCounter = 0;
export function createMappingId(): string {
  idCounter += 1;
  return `map_${Date.now().toString(36)}_${idCounter}_${Math.random().toString(36).slice(2, 7)}`;
}
