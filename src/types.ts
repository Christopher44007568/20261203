export type ScopeId = 'global' | 'project' | 'user';

export type IconName =
  | 'chat'
  | 'chart'
  | 'bell'
  | 'file-text'
  | 'archive'
  | 'trend'
  | 'flask'
  | 'import'
  | 'export'
  | 'reset'
  | 'lock'
  | 'pause'
  | 'undo'
  | 'info'
  | 'check'
  | 'close'
  | 'warning'
  | 'arrow-up'
  | 'swap';

export interface ScopeDef {
  id: ScopeId;
  label: string;
  shortLabel: string;
  description: string;
  /** 数值越大优先级越高：user > project > global > 目录默认值 */
  precedence: number;
}

export interface FlagDef {
  key: string;
  name: string;
  description: string;
  category: string;
  /** 目录内置默认值（所有作用域均无覆盖时生效） */
  defaultValue: boolean;
  /** 依赖的父开关 key；任一依赖未满足则本开关被锁定 */
  dependsOn: string[];
  /** 回退开关 key：依赖未满足导致本功能不可用时，界面入口改由该开关决定 */
  fallbackKey?: string;
  /** 关联的演示界面入口 id */
  entryId?: string;
  /** 风险等级，用于面板提示 */
  risk?: 'low' | 'medium' | 'high';
}

/** 每个作用域一层覆盖表：scope -> flagKey -> 用户选择 */
export type OverrideMap = Record<ScopeId, Record<string, boolean>>;

export interface PersistedConfig {
  app: string;
  version: 1;
  activeScope: ScopeId;
  overrides: OverrideMap;
  updatedAt: string;
}

export type BlockState = 'off' | 'blocked';

export interface BlockReason {
  /** 直接依赖的开关 key */
  key: string;
  name: string;
  /** off：依赖开关被显式关闭；blocked：依赖自身因更上游依赖被锁定 */
  state: BlockState;
  /** 可直接展示给用户的中文原因 */
  message: string;
}

export interface FlagEvaluation {
  def: FlagDef;
  /** 跨作用域优先级合并后的选择（不被依赖改写，锁定期间始终保留） */
  rawValue: boolean;
  /** 依赖链是否全部满足（每个依赖都 available 且 rawValue 为 true） */
  available: boolean;
  /** 未满足的直接依赖原因（含上游传递说明） */
  blockedReasons: BlockReason[];
  /** 最终用于界面入口的值：可用时取 rawValue；被锁定时取回退开关的有效值，无回退则 false */
  effectiveValue: boolean;
  /** 本次求值是否走了回退开关 */
  usedFallback: boolean;
  /** 回退开关的求值结果（若配置） */
  fallbackEvaluation?: FlagEvaluation;
  /** 当前编辑作用域层解析出的值（本层显式值优先，否则继承低层） */
  scopeLayerValue: boolean;
  /** 当前层显示值的来源：本层 / 某个更低作用域 / 目录默认值 */
  inheritedFrom: ScopeId | 'default';
  /** 当前作用域是否存在显式覆盖 */
  scopeHasOverride: boolean;
  /** 若更高优先级作用域存在覆盖，记录该作用域 */
  overriddenByHigherScope: ScopeId | null;
}

export interface DemoEntry {
  id: string;
  title: string;
  description: string;
  icon: IconName;
  flagKey: string;
  badge?: string;
}

export type DecisionChoice = 'keep-local' | 'use-import' | 'skip';

export interface ImportPlanItem {
  id: string;
  scope: ScopeId;
  key: string;
  kind: 'conflict' | 'new' | 'unknown';
  label: string;
  scopeLabel: string;
  localValue?: boolean;
  incomingValue: boolean;
  def?: FlagDef;
}

export interface ImportPlan {
  fileName: string;
  importedAt?: string;
  items: ImportPlanItem[];
  conflictCount: number;
  newCount: number;
  unknownCount: number;
}
