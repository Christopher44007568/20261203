import type { FieldDef, FieldType, Operator } from './types';

export interface OperatorDef {
  value: Operator;
  label: string;
  /** 需要主值输入框 */
  needsValue: boolean;
  /** between 的第二输入框 */
  needsValue2: boolean;
  /** in / notIn 的多选输入 */
  needsMulti: boolean;
}

const OP: Record<Operator, OperatorDef> = {
  equals: { value: 'equals', label: '等于', needsValue: true, needsValue2: false, needsMulti: false },
  notEquals: { value: 'notEquals', label: '不等于', needsValue: true, needsValue2: false, needsMulti: false },
  contains: { value: 'contains', label: '包含', needsValue: true, needsValue2: false, needsMulti: false },
  notContains: { value: 'notContains', label: '不包含', needsValue: true, needsValue2: false, needsMulti: false },
  startsWith: { value: 'startsWith', label: '开头是', needsValue: true, needsValue2: false, needsMulti: false },
  endsWith: { value: 'endsWith', label: '结尾是', needsValue: true, needsValue2: false, needsMulti: false },
  gt: { value: 'gt', label: '大于', needsValue: true, needsValue2: false, needsMulti: false },
  gte: { value: 'gte', label: '大于等于', needsValue: true, needsValue2: false, needsMulti: false },
  lt: { value: 'lt', label: '小于', needsValue: true, needsValue2: false, needsMulti: false },
  lte: { value: 'lte', label: '小于等于', needsValue: true, needsValue2: false, needsMulti: false },
  between: { value: 'between', label: '介于', needsValue: true, needsValue2: true, needsMulti: false },
  in: { value: 'in', label: '属于任一', needsValue: false, needsValue2: false, needsMulti: true },
  notIn: { value: 'notIn', label: '不属于任一', needsValue: false, needsValue2: false, needsMulti: true },
  isEmpty: { value: 'isEmpty', label: '为空', needsValue: false, needsValue2: false, needsMulti: false },
  isNotEmpty: { value: 'isNotEmpty', label: '不为空', needsValue: false, needsValue2: false, needsMulti: false },
  isTrue: { value: 'isTrue', label: '为真', needsValue: false, needsValue2: false, needsMulti: false },
  isFalse: { value: 'isFalse', label: '为假', needsValue: false, needsValue2: false, needsMulti: false },
};

export const ALL_OPERATORS: OperatorDef[] = Object.values(OP);

const OPERATORS_BY_TYPE: Record<FieldType, Operator[]> = {
  text: ['equals', 'notEquals', 'contains', 'notContains', 'startsWith', 'endsWith', 'isEmpty', 'isNotEmpty'],
  number: ['equals', 'notEquals', 'gt', 'gte', 'lt', 'lte', 'between', 'isEmpty', 'isNotEmpty'],
  date: ['equals', 'notEquals', 'gt', 'gte', 'lt', 'lte', 'between', 'isEmpty', 'isNotEmpty'],
  select: ['equals', 'notEquals', 'in', 'notIn', 'isEmpty', 'isNotEmpty'],
  multiselect: ['contains', 'notContains', 'in', 'notIn', 'isEmpty', 'isNotEmpty'],
  boolean: ['isTrue', 'isFalse'],
};

export function operatorsFor(type: FieldType): OperatorDef[] {
  return OPERATORS_BY_TYPE[type].map((op) => OP[op]);
}

export function getOperatorDef(op: Operator): OperatorDef {
  return OP[op];
}

export const FIELDS: FieldDef[] = [
  { key: 'name', label: '姓名', type: 'text' },
  { key: 'department', label: '部门', type: 'select', options: ['工程部', '产品部', '市场部', '人事部', '财务部'] },
  { key: 'role', label: '岗位', type: 'text' },
  { key: 'age', label: '年龄', type: 'number' },
  { key: 'salary', label: '月薪', type: 'number' },
  { key: 'joinedAt', label: '入职日期', type: 'date' },
  { key: 'skills', label: '技能', type: 'multiselect', options: ['React', 'TypeScript', 'Node.js', 'Python', 'Go', 'SQL', '设计'] },
  { key: 'active', label: '在职', type: 'boolean' },
];

export const FIELD_MAP: Map<string, FieldDef> = new Map(FIELDS.map((field) => [field.key, field]));
