<script setup lang="ts">
import { computed } from 'vue';
import { KEY_SCENARIO } from '../data/tagTree';
import type { TagSelectorApi } from '../composables/useTagSelector';

const props = defineProps<{
  selector: TagSelectorApi;
}>();

const emit = defineEmits<{
  replay: [];
  collapseTest: [];
}>();

const rootStatus = computed(() => props.selector.actions.statusOf(KEY_SCENARIO.rootId));
const childStatus = computed(() => props.selector.actions.statusOf(KEY_SCENARIO.childId));

const checks = computed(() => [
  {
    label: '父级全选后取消一个子项',
    detail: `前端技术 ${rootStatus.value.selectedCount}/${rootStatus.value.countableCount}`,
    passed: rootStatus.value.state === 'partial',
  },
  {
    label: 'Vue 3 保持未选中',
    detail: `Vue 3 ${childStatus.value.selectedCount}/${childStatus.value.countableCount}`,
    passed: childStatus.value.state === 'empty',
  },
  {
    label: '取消结果可作为例外覆盖',
    detail: childStatus.value.policy === 'exception' ? '例外规则已启用' : '尚未标记例外',
    passed: childStatus.value.policy === 'exception',
  },
]);
</script>

<template>
  <section class="scenario-card">
    <div class="scenario-card__heading">
      <div>
        <h2>关键链路验收</h2>
        <p>全选父级 → 取消单个子项 → 标记例外 → 折叠再展开</p>
      </div>
      <span class="scenario-card__badge">Vue 3 · TS</span>
    </div>

    <ul class="check-list">
      <li v-for="check in checks" :key="check.label" class="check-item" :class="{ 'is-passed': check.passed }">
        <span class="check-item__icon" aria-hidden="true">{{ check.passed ? '✓' : '·' }}</span>
        <div>
          <strong>{{ check.label }}</strong>
          <small>{{ check.detail }}</small>
        </div>
      </li>
    </ul>

    <div class="scenario-card__actions">
      <button type="button" class="button button--primary" @click="emit('replay')">一键复现场景</button>
      <button type="button" class="button button--secondary" @click="emit('collapseTest')">折叠/展开校验</button>
    </div>
  </section>
</template>
