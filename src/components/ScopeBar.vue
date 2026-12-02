<script setup lang="ts">
import { computed } from 'vue';
import { SCOPES } from '../data/scopes';
import { store } from '../core/store';
import type { ScopeId } from '../types';

const overrideCounts = computed<Record<ScopeId, number>>(() => {
  const counts: Record<ScopeId, number> = { global: 0, project: 0, user: 0 };
  (Object.keys(counts) as ScopeId[]).forEach((scope) => {
    counts[scope] = Object.keys(store.state.overrides[scope]).length;
  });
  return counts;
});

const activeScopeDef = computed(
  () => SCOPES.find((scope) => scope.id === store.state.activeScope) ?? SCOPES[2],
);

function select(scope: ScopeId): void {
  store.setScope(scope);
}
</script>

<template>
  <div class="scope-bar">
    <div
      class="scope-segmented"
      role="tablist"
      aria-label="配置作用域"
      data-testid="scope-bar"
    >
      <button
        v-for="scope in SCOPES"
        :key="scope.id"
        type="button"
        role="tab"
        class="scope-tab"
        :aria-pressed="store.state.activeScope === scope.id"
        :aria-selected="store.state.activeScope === scope.id"
        :data-testid="`scope-tab-${scope.id}`"
        @click="select(scope.id)"
      >
        <span>{{ scope.label }}</span>
        <span class="scope-count" :data-testid="`scope-count-${scope.id}`">
          {{ overrideCounts[scope.id] }}
        </span>
      </button>
    </div>
    <p class="scope-desc" data-testid="scope-desc">
      <b>{{ activeScopeDef.label }}：</b>{{ activeScopeDef.description }}
      优先级从高到低为「个人 → 项目 → 全局 → 目录默认值」，刷新后各层覆盖均会保留。
    </p>
  </div>
</template>
