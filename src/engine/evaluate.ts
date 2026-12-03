import { FIELD_MAP, getOperatorDef } from './fields';
import type {
  EvaluateResult,
  InvalidRule,
  RecordData,
  RuleCondition,
  RuleGroup,
  RuleNode,
} from './types';

function isEmptyValue(raw: unknown): boolean {
  if (raw === null || raw === undefined) return true;
  if (typeof raw === 'string') return raw.trim() === '';
  if (Array.isArray(raw)) return raw.length === 0;
  return false;
}

function asText(raw: unknown): string {
  if (raw === null || raw === undefined) return '';
  return String(raw);
}

function asNumber(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw)) return raw;
  if (typeof raw === 'string' && raw.trim() !== '' && Number.isFinite(Number(raw.trim()))) {
    return Number(raw.trim());
  }
  return null;
}

function parseUserNumber(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const num = Number(trimmed);
  return Number.isFinite(num) ? num : null;
}

function parseUserDate(text: string): number | null {
  const trimmed = text.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return null;
  const time = Date.parse(`${trimmed}T00:00:00Z`);
  return Number.isNaN(time) ? null : time;
}

function dataDateValue(raw: unknown): number | null {
  if (raw instanceof Date) return Number.isNaN(raw.getTime()) ? null : raw.getTime();
  if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) return parseUserDate(raw);
  return null;
}

/** 校验单条条件；无效时返回原因，有效时返回 null */
export function validateCondition(node: RuleCondition): string | null {
  const field = FIELD_MAP.get(node.field);
  if (!field) return `字段 “${node.field}” 不存在`;
  const def = getOperatorDef(node.operator);
  if (!def) return `操作符 “${node.operator}” 不可用`;

  if (def.needsValue) {
    if (node.value.trim() === '') return '请填写条件值';
    if (field.type === 'number' && parseUserNumber(node.value) === null) {
      return '条件值必须是数字';
    }
    if (field.type === 'date' && parseUserDate(node.value) === null) {
      return '条件值必须是有效日期（YYYY-MM-DD）';
    }
  }
  if (def.needsValue2) {
    if (node.value2.trim() === '') return '请填写区间结束值';
    if (field.type === 'number') {
      const start = parseUserNumber(node.value);
      const end = parseUserNumber(node.value2);
      if (end === null) return '区间结束值必须是数字';
      if (start !== null && start > end) return '区间起始值不能大于结束值';
    }
    if (field.type === 'date') {
      const start = parseUserDate(node.value);
      const end = parseUserDate(node.value2);
      if (end === null) return '区间结束值必须是有效日期';
      if (start !== null && start > end) return '区间起始日期不能晚于结束日期';
    }
  }
  if (def.needsMulti && node.multiValue.length === 0) {
    return '请至少选择一个候选值';
  }
  return null;
}

function matchCondition(node: RuleCondition, record: RecordData): boolean {
  const field = FIELD_MAP.get(node.field);
  if (!field) return false;
  const raw = record[node.field];
  const op = node.operator;

  switch (field.type) {
    case 'text':
    case 'select': {
      const text = asText(raw);
      const target = node.value.trim();
      switch (op) {
        case 'equals': return text === target;
        case 'notEquals': return text !== target;
        case 'contains': return text.toLowerCase().includes(target.toLowerCase());
        case 'notContains': return !text.toLowerCase().includes(target.toLowerCase());
        case 'startsWith': return text.toLowerCase().startsWith(target.toLowerCase());
        case 'endsWith': return text.toLowerCase().endsWith(target.toLowerCase());
        case 'isEmpty': return isEmptyValue(raw);
        case 'isNotEmpty': return !isEmptyValue(raw);
        default: return false;
      }
    }
    case 'number': {
      const num = asNumber(raw);
      const target = parseUserNumber(node.value);
      const target2 = parseUserNumber(node.value2);
      switch (op) {
        case 'equals': return num !== null && target !== null && num === target;
        case 'notEquals': return num !== null && target !== null && num !== target;
        case 'gt': return num !== null && target !== null && num > target;
        case 'gte': return num !== null && target !== null && num >= target;
        case 'lt': return num !== null && target !== null && num < target;
        case 'lte': return num !== null && target !== null && num <= target;
        case 'between':
          return num !== null && target !== null && target2 !== null && num >= target && num <= target2;
        case 'isEmpty': return isEmptyValue(raw);
        case 'isNotEmpty': return !isEmptyValue(raw);
        default: return false;
      }
    }
    case 'date': {
      const current = dataDateValue(raw);
      const target = parseUserDate(node.value);
      const target2 = parseUserDate(node.value2);
      switch (op) {
        case 'equals': return current !== null && target !== null && current === target;
        case 'notEquals': return current !== null && target !== null && current !== target;
        case 'gt': return current !== null && target !== null && current > target;
        case 'gte': return current !== null && target !== null && current >= target;
        case 'lt': return current !== null && target !== null && current < target;
        case 'lte': return current !== null && target !== null && current <= target;
        case 'between':
          return current !== null && target !== null && target2 !== null && current >= target && current <= target2;
        case 'isEmpty': return isEmptyValue(raw);
        case 'isNotEmpty': return !isEmptyValue(raw);
        default: return false;
      }
    }
    case 'multiselect': {
      const list = Array.isArray(raw) ? raw.map((item) => asText(item)) : [];
      const target = node.value.trim();
      switch (op) {
        case 'contains': return list.some((item) => item.toLowerCase() === target.toLowerCase());
        case 'notContains': return !list.some((item) => item.toLowerCase() === target.toLowerCase());
        case 'in': return node.multiValue.some((value) => list.includes(value));
        case 'notIn': return !node.multiValue.some((value) => list.includes(value));
        case 'isEmpty': return isEmptyValue(raw);
        case 'isNotEmpty': return !isEmptyValue(raw);
        default: return false;
      }
    }
    case 'boolean': {
      const flag = raw === true;
      if (op === 'isTrue') return flag;
      if (op === 'isFalse') return !flag;
      return false;
    }
    default:
      return false;
  }
}

interface GroupEvaluation {
  /** 分组中是否存在可参与计算的有效条件（递归） */
  hasEffective: boolean;
  /** 分组有效条件对当前记录的判定 */
  result: boolean;
  invalid: InvalidRule[];
}

function evaluateGroup(group: RuleGroup, record: RecordData): GroupEvaluation {
  const invalid: InvalidRule[] = [];
  const outcomes: boolean[] = [];
  let hasEffective = false;

  for (const child of group.children) {
    if (child.kind === 'condition') {
      const message = validateCondition(child);
      if (message) {
        invalid.push({ id: child.id, message });
        continue;
      }
      hasEffective = true;
      outcomes.push(matchCondition(child, record));
    } else {
      const nested = evaluateGroup(child, record);
      invalid.push(...nested.invalid);
      if (child.children.length === 0) {
        invalid.push({ id: child.id, message: '空分组不参与筛选' });
      }
      if (nested.hasEffective) {
        hasEffective = true;
        outcomes.push(nested.result);
      }
    }
  }

  if (!hasEffective) {
    return { hasEffective: false, result: false, invalid };
  }
  const result =
    group.combinator === 'and'
      ? outcomes.every(Boolean)
      : outcomes.some(Boolean);
  return { hasEffective, result, invalid };
}

export function evaluateTree(root: RuleGroup, records: RecordData[]): EvaluateResult {
  const invalidMap = new Map<string, string>();
  const matched: RecordData[] = [];
  let hasEffectiveRules = false;

  for (const record of records) {
    const evaluation = evaluateGroup(root, record);
    hasEffectiveRules = hasEffectiveRules || evaluation.hasEffective;
    for (const item of evaluation.invalid) {
      if (!invalidMap.has(item.id)) invalidMap.set(item.id, item.message);
    }
    if (evaluation.hasEffective && evaluation.result) matched.push(record);
  }

  if (root.children.length === 0) {
    invalidMap.set(root.id, '空分组不参与筛选');
  }

  return {
    matched,
    matchCount: hasEffectiveRules ? matched.length : 0,
    invalid: [...invalidMap].map(([id, message]) => ({ id, message })),
    hasEffectiveRules,
  };
}

export function countNodes(node: RuleNode): { groups: number; conditions: number } {
  if (node.kind === 'condition') return { groups: 0, conditions: 1 };
  return node.children.reduce(
    (acc, child) => {
      const part = countNodes(child);
      return { groups: acc.groups + part.groups, conditions: acc.conditions + part.conditions };
    },
    { groups: 1, conditions: 0 },
  );
}
