<script setup lang="ts">
import { computed } from 'vue';
import { SCOPE_MAP } from '../data/scopes';
import { store } from '../core/store';
import Icon from './Icon.vue';
import type { FlagEvaluation, ScopeId } from '../types';

const props = defineProps<{ evaluation: FlagEvaluation }>();

const evalMap = store.evaluations;

const locked = computed(() => !props.evaluation.available);

const scopeLabel = computed(() => SCOPE_MAP[store.state.activeScope as ScopeId]?.label ?? '当前作用域');

const inheritedFromLabel = computed(() => {
  const from = props.evaluation.scopeHasOverride
    ? store.state.activeScope
    : props.evaluation.inheritedFrom;
  if (from === 'default') return '目录默认值';
  return SCOPE_MAP[from as ScopeId]?.label ?? '低层作用域';
});

function depEvaluation(depKey: string): FlagEvaluation | undefined {
  return evalMap.value.get(depKey);
}

function depChipClass(dep: FlagEvaluation | undefined): string {
  if (!dep) return 'rel';
  if (!dep.available) return 'rel rel--blocked';
  if (!dep.rawValue) return 'rel rel--off';
  return 'rel';
}

function depTitle(dep: FlagEvaluation | undefined): string {
  if (!dep) return '依赖开关不存在';
  if (!dep.available) return dep.blockedReasons[0]?.message ?? '依赖开关被锁定';
  if (!dep.rawValue) return `依赖开关「${dep.def.name}」已关闭`;
  return `依赖开关「${dep.def.name}」正常开启`;
}

function fallbackStateText(): string {
  const fb = props.evaluation.fallbackEvaluation;
  if (!fb) return '';
  return `回退开关「${fb.def.name}」当前为${fb.effectiveValue ? '开启' : '关闭'}`;
}

function onToggle(): void {
  store.toggleFlag(props.evaluation.def.key);
}

function onClearLayer(): void {
  store.clearScopeOverride(props.evaluation.def.key);
}

function onResetDefault(): void {
  store.resetFlagAllScopes(props.evaluation.def.key);
}
</script>

<template>
  <article
    class="flag-row"
    :class="{ 'flag-row--locked': locked }"
    :data-testid="`flag-row-${evaluation.def.key}`"
    :data-flag-key="evaluation.def.key"
  >
    <div class="flag-main">
      <div class="flag-title-line">
        <span class="flag-name">{{ evaluation.def.name }}</span>
        <span class="chip chip--category">{{ evaluation.def.category }}</span>
        <span class="chip chip--key">{{ evaluation.def.key }}</span>
        <span
          v-if="evaluation.def.risk === 'high'"
          class="chip chip--risk-high"
          title="高风险开关，变更前请确认影响"
        >
          高风险
        </span>
        <span
          v-else-if="evaluation.def.risk === 'medium'"
          class="chip chip--risk-medium"
        >
          中风险
        </span>
      </div>

      <p class="flag-desc">{{ evaluation.def.description }}</p>

      <div class="flag-relations">
        <span
          v-for="depKey in evaluation.def.dependsOn"
          :key="depKey"
          class="rel"
          :class="depChipClass(depEvaluation(depKey))"
          :title="depTitle(depEvaluation(depKey))"
          :data-testid="`dep-chip-${evaluation.def.key}-${depKey}`"
        >
          <span class="rel-dot" aria-hidden="true"></span>
          依赖 · {{ depEvaluation(depKey)?.def.name ?? depKey }}
        </span>

        <span
          v-if="evaluation.def.fallbackKey"
          class="rel rel--fallback"
          :title="fallbackStateText()"
          :data-testid="`fallback-chip-${evaluation.def.key}`"
        >
          <span class="rel-dot" aria-hidden="true"></span>
          回退 · {{ evaluation.fallbackEvaluation?.def.name ?? evaluation.def.fallbackKey }}
        </span>

        <span class="meta-tag" :data-testid="`default-tag-${evaluation.def.key}`">
          目录默认：<b>{{ evaluation.def.defaultValue ? '开' : '关' }}</b>
        </span>

        <span
          v-if="evaluation.scopeHasOverride"
          class="meta-tag meta-tag--override"
          :data-testid="`scope-override-tag-${evaluation.def.key}`"
        >
          <span class="meta-dot" aria-hidden="true"></span>{{ scopeLabel }}层已设置
        </span>
        <span v-else class="meta-tag" :data-testid="`scope-inherit-tag-${evaluation.def.key}`">
          <span class="meta-dot meta-dot--hollow" aria-hidden="true"></span>当前层未覆盖，继承自「{{ inheritedFromLabel }}」
        </span>

        <span
          v-if="evaluation.overriddenByHigherScope"
          class="meta-tag meta-tag--higher"
          :data-testid="`higher-scope-tag-${evaluation.def.key}`"
        >
          <Icon name="arrow-up" :size="12" /> 已被「{{ SCOPE_MAP[evaluation.overriddenByHigherScope].label }}」层覆盖
        </span>
      </div>

      <div
        v-if="locked"
        class="reason-box"
        role="note"
        :data-testid="`flag-reason-${evaluation.def.key}`"
      >
        <span class="reason-icon-inline"><Icon name="lock" :size="15" /></span>
        <div>
          <ul>
            <li
              v-for="reason in evaluation.blockedReasons"
              :key="reason.key"
              :data-testid="`flag-reason-line-${evaluation.def.key}-${reason.key}`"
            >
              {{ reason.message }}
            </li>
          </ul>
          <p class="preserve-note" :data-testid="`flag-preserved-${evaluation.def.key}`">
            依赖锁定中：自动禁用该开关，但已保留你的原选择「{{ evaluation.rawValue ? '开启' : '关闭' }}」；
            上游开关恢复后将自动解除锁定并沿用该选择。
          </p>
          <p v-if="evaluation.usedFallback && evaluation.fallbackEvaluation" class="preserve-note">
            回退策略生效：界面入口改由「{{ evaluation.fallbackEvaluation.def.name }}」决定，
            其当前为{{ evaluation.fallbackEvaluation.effectiveValue ? '开启' : '关闭' }}。
          </p>
        </div>
      </div>

      <div
        v-else-if="!evaluation.rawValue"
        class="reason-box reason-box--off"
        role="note"
        :data-testid="`flag-off-note-${evaluation.def.key}`"
      >
        <span class="reason-icon-inline"><Icon name="pause" :size="15" /></span>
        <div>
          <p style="margin: 0">该开关当前为关闭状态，关联界面入口将不可用；打开开关即可恢复。</p>
        </div>
      </div>
    </div>

    <div class="flag-control">
      <button
        type="button"
        role="switch"
        class="switch"
        :class="{ 'is-locked': locked }"
        :aria-checked="evaluation.scopeLayerValue"
        :aria-disabled="locked"
        :disabled="locked"
        :aria-label="`${evaluation.def.name}开关`"
        :title="locked ? evaluation.blockedReasons[0]?.message : evaluation.def.description"
        :data-testid="`flag-toggle-${evaluation.def.key}`"
        :data-raw-value="String(evaluation.rawValue)"
        :data-available="String(evaluation.available)"
        :data-blocked="String(locked)"
        :data-scope-value="String(evaluation.scopeLayerValue)"
        @click="onToggle"
      >
        <span class="switch__knob">
          <Icon v-if="locked" name="lock" :size="11" class="switch-knob-icon" />
          <Icon v-else-if="evaluation.scopeLayerValue" name="check" :size="13" class="switch-knob-icon" />
        </span>
      </button>

      <div class="control-mini">
        <button
          v-if="evaluation.scopeHasOverride"
          type="button"
          class="mini-btn"
          :data-testid="`clear-layer-${evaluation.def.key}`"
          :title="`清除${scopeLabel}层覆盖，恢复继承`"
          @click="onClearLayer"
        >
          清除本层
        </button>
        <button
          type="button"
          class="mini-btn"
          :data-testid="`reset-flag-${evaluation.def.key}`"
          title="清除所有作用域覆盖，恢复目录默认值"
          @click="onResetDefault"
        >
          恢复默认
        </button>
      </div>
    </div>
  </article>
</template>
