export type FieldType =
  | 'text'
  | 'number'
  | 'date'
  | 'select'
  | 'multiselect'
  | 'boolean';

export interface FieldDef {
  key: string;
  label: string;
  type: FieldType;
  options?: string[];
}

export type Operator =
  | 'equals'
  | 'notEquals'
  | 'contains'
  | 'notContains'
  | 'startsWith'
  | 'endsWith'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'in'
  | 'notIn'
  | 'isEmpty'
  | 'isNotEmpty'
  | 'isTrue'
  | 'isFalse';

export type Combinator = 'and' | 'or';

export interface RuleCondition {
  id: string;
  kind: 'condition';
  field: string;
  operator: Operator;
  /** 主输入值，统一以字符串保存 */
  value: string;
  /** between 使用的第二值 */
  value2: string;
  /** in / notIn 使用的多选值 */
  multiValue: string[];
}

export interface RuleGroup {
  id: string;
  kind: 'group';
  combinator: Combinator;
  children: RuleNode[];
}

export type RuleNode = RuleCondition | RuleGroup;

export type RecordData = Record<string, unknown>;

export interface InvalidRule {
  id: string;
  message: string;
}

export interface EvaluateResult {
  matched: RecordData[];
  matchCount: number;
  invalid: InvalidRule[];
  /** 树中是否还存在任何有效条件 */
  hasEffectiveRules: boolean;
}
