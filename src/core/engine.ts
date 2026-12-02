import { SCOPE_ORDER, SCOPE_MAP } from '../data/scopes';
import type {
  BlockReason,
  FlagDef,
  FlagEvaluation,
  OverrideMap,
  ScopeId,
} from '../types';

export function createEmptyOverrides(): OverrideMap {
  return { global: {}, project: {}, user: {} };
}

/** 按优先级合并所有作用域覆盖，得到开关的“用户选择”（不含依赖拦截） */
export function resolveRawValue(def: FlagDef, overrides: OverrideMap): boolean {
  for (const scopeId of SCOPE_ORDER) {
    const value = overrides[scopeId]?.[def.key];
    if (typeof value === 'boolean') return value;
  }
  return def.defaultValue;
}

export interface ScopeLayerResolution {
  value: boolean;
  hasOverride: boolean;
  inheritedFrom: ScopeId | 'default';
}

/**
 * 解析某个编辑作用域下开关显示的值：
 * 本层显式覆盖优先；否则向更低优先级作用域继承；最终落到目录默认值。
 */
export function resolveScopeLayerValue(
  def: FlagDef,
  overrides: OverrideMap,
  activeScope: ScopeId,
): ScopeLayerResolution {
  const own = overrides[activeScope]?.[def.key];
  if (typeof own === 'boolean') {
    return { value: own, hasOverride: true, inheritedFrom: activeScope };
  }
  const activeIndex = SCOPE_ORDER.indexOf(activeScope);
  for (let i = activeIndex + 1; i < SCOPE_ORDER.length; i += 1) {
    const lowerScope = SCOPE_ORDER[i];
    const lowerValue = overrides[lowerScope]?.[def.key];
    if (typeof lowerValue === 'boolean') {
      return { value: lowerValue, hasOverride: false, inheritedFrom: lowerScope };
    }
  }
  return { value: def.defaultValue, hasOverride: false, inheritedFrom: 'default' };
}

/** 查找是否有更高优先级作用域覆盖了该开关（用于提示“已被上层覆盖”） */
export function findHigherScopeOverride(
  def: FlagDef,
  overrides: OverrideMap,
  activeScope: ScopeId,
): ScopeId | null {
  const activeIndex = SCOPE_ORDER.indexOf(activeScope);
  for (let i = 0; i < activeIndex; i += 1) {
    const higherScope = SCOPE_ORDER[i];
    if (typeof overrides[higherScope]?.[def.key] === 'boolean') return higherScope;
  }
  return null;
}

function buildReason(dep: FlagEvaluation): BlockReason {
  if (!dep.available) {
    const root = dep.blockedReasons[0];
    const rootDetail = root ? `（根因：${root.message}）` : '';
    return {
      key: dep.def.key,
      name: dep.def.name,
      state: 'blocked',
      message: `依赖开关「${dep.def.name}」自身已被锁定${rootDetail}`,
    };
  }
  return {
    key: dep.def.key,
    name: dep.def.name,
    state: 'off',
    message: `依赖开关「${dep.def.name}」已关闭`,
  };
}

interface EvalContext {
  defs: Map<string, FlagDef>;
  overrides: OverrideMap;
  activeScope: ScopeId;
  cache: Map<string, FlagEvaluation>;
  visiting: Set<string>;
}

function evaluateKey(key: string, ctx: EvalContext): FlagEvaluation {
  const cached = ctx.cache.get(key);
  if (cached) return cached;
  const def = ctx.defs.get(key);
  if (!def) throw new Error(`未知开关 key: ${key}`);

  if (ctx.visiting.has(key)) {
    // 目录保证无环；这里仅作防御，避免异常数据导致无限递归
    const cycleReason: BlockReason = {
      key,
      name: def.name,
      state: 'blocked',
      message: `检测到「${def.name}」的依赖关系存在循环`,
    };
    const layer = resolveScopeLayerValue(def, ctx.overrides, ctx.activeScope);
    const cycleEval: FlagEvaluation = {
      def,
      rawValue: def.defaultValue,
      available: false,
      blockedReasons: [cycleReason],
      effectiveValue: false,
      usedFallback: false,
      scopeLayerValue: layer.value,
      inheritedFrom: layer.inheritedFrom,
      scopeHasOverride: layer.hasOverride,
      overriddenByHigherScope: null,
    };
    return cycleEval;
  }

  ctx.visiting.add(key);
  const rawValue = resolveRawValue(def, ctx.overrides);
  const blockedReasons: BlockReason[] = [];

  for (const depKey of def.dependsOn) {
    const dep = evaluateKey(depKey, ctx);
    if (!dep.available || !dep.rawValue) {
      blockedReasons.push(buildReason(dep));
    }
  }
  ctx.visiting.delete(key);

  const available = blockedReasons.length === 0;
  let usedFallback = false;
  let fallbackEvaluation: FlagEvaluation | undefined;
  let effectiveValue = rawValue;

  if (!available && def.fallbackKey) {
    fallbackEvaluation = evaluateKey(def.fallbackKey, ctx);
    effectiveValue = fallbackEvaluation.effectiveValue;
    usedFallback = true;
  } else if (!available) {
    effectiveValue = false;
  }

  const layer = resolveScopeLayerValue(def, ctx.overrides, ctx.activeScope);
  const evaluation: FlagEvaluation = {
    def,
    rawValue,
    available,
    blockedReasons,
    effectiveValue,
    usedFallback,
    fallbackEvaluation,
    scopeLayerValue: layer.value,
    inheritedFrom: layer.inheritedFrom,
    scopeHasOverride: layer.hasOverride,
    overriddenByHigherScope: findHigherScopeOverride(def, ctx.overrides, ctx.activeScope),
  };
  ctx.cache.set(key, evaluation);
  return evaluation;
}

/** 对整个目录求值，返回 key -> FlagEvaluation */
export function evaluateAll(
  catalog: FlagDef[],
  overrides: OverrideMap,
  activeScope: ScopeId,
): Map<string, FlagEvaluation> {
  const ctx: EvalContext = {
    defs: new Map(catalog.map((flag) => [flag.key, flag])),
    overrides,
    activeScope,
    cache: new Map(),
    visiting: new Set(),
  };
  return new Map(catalog.map((def) => [def.key, evaluateKey(def.key, ctx)]));
}

/** 生成入口不可用的完整说明（用于界面角标与详情） */
export function describeUnavailable(evaluation: FlagEvaluation): string[] {
  if (evaluation.available && evaluation.rawValue) return [];
  const lines: string[] = [];
  if (!evaluation.available) {
    for (const reason of evaluation.blockedReasons) lines.push(reason.message);
    if (evaluation.usedFallback && evaluation.fallbackEvaluation) {
      const fb = evaluation.fallbackEvaluation;
      lines.push(
        `已启用回退开关「${fb.def.name}」，回退通道当前为${fb.effectiveValue ? '开启' : '关闭'}`,
      );
    } else {
      lines.push('未配置可用的回退开关，入口暂时不可用');
    }
  } else if (!evaluation.rawValue) {
    lines.push(`开关「${evaluation.def.name}」当前为关闭状态`);
  }
  return lines;
}

export function scopeLabel(scopeId: ScopeId): string {
  return SCOPE_MAP[scopeId]?.label ?? scopeId;
}
