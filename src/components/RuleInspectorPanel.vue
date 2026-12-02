<script setup lang="ts">
import { computed } from 'vue';
import type { TagSelectorApi } from '../composables/useTagSelector';

const props = defineProps<{
  selector: TagSelectorApi;
}>();

interface RuleTagView {
  id: string;
  label: string;
  path: string;
}

function toRuleView(id: string): RuleTagView {
  const node = props.selector.index.nodes.get(id);
  const pathParts: string[] = [];
  let currentId: string | null = id;
  while (currentId) {
    const current = props.selector.index.nodes.get(currentId);
    if (!current) break;
    pathParts.unshift(current.label);
    currentId = props.selector.index.parentById.get(currentId) ?? null;
  }
  return { id, label: node?.label ?? id, path: pathParts.join(' / ') };
}

const forbiddenTags = computed(() => props.selector.forbiddenIds.value.map(toRuleView));
const exceptionTags = computed(() => props.selector.exceptionIds.value.map(toRuleView));

const stateJson = computed(() =>
  JSON.stringify(
    {
      checked: [...props.selector.state.checked].sort(),
      policies: Object.fromEntries([...props.selector.state.policies].sort(([a], [b]) => a.localeCompare(b))),
      expanded: [...props.selector.state.expanded].sort(),
    },
    null,
    2,
  ),
);

function restoreInherit(id: string, policy: 'forbidden' | 'exception'): void {
  props.selector.actions.togglePolicy(id, policy);
}

function copyState(): void {
  navigator.clipboard?.writeText(stateJson.value).catch(() => undefined);
}
</script>

<template>
  <section class="panel">
    <header class="panel__header">
      <div>
        <h2>规则与状态</h2>
        <p>禁止为硬约束；例外分支不被祖先批量操作覆盖</p>
      </div>
    </header>

    <div class="rule-group">
      <h3 class="rule-group__title rule-group__title--forbidden">禁止选择（{{ forbiddenTags.length }}）</h3>
      <p v-if="forbiddenTags.length === 0" class="rule-empty">暂无禁止标签</p>
      <ul v-else class="rule-list">
        <li v-for="tag in forbiddenTags" :key="tag.id" class="rule-item" :title="tag.path">
          <span class="rule-item__label">{{ tag.label }}</span>
          <button type="button" class="text-button" @click="restoreInherit(tag.id, 'forbidden')">恢复继承</button>
        </li>
      </ul>
    </div>

    <div class="rule-group">
      <h3 class="rule-group__title rule-group__title--exception">例外覆盖（{{ exceptionTags.length }}）</h3>
      <p v-if="exceptionTags.length === 0" class="rule-empty">暂无例外节点；取消子项后可点击该行“例外”锁定</p>
      <ul v-else class="rule-list">
        <li v-for="tag in exceptionTags" :key="tag.id" class="rule-item" :title="tag.path">
          <span class="rule-item__label">{{ tag.label }}</span>
          <button type="button" class="text-button" @click="restoreInherit(tag.id, 'exception')">恢复继承</button>
        </li>
      </ul>
    </div>

    <details class="state-inspector">
      <summary>查看实际状态 JSON</summary>
      <div class="state-inspector__toolbar">
        <span>选择集、规则与展开集合分别存储</span>
        <button type="button" class="text-button" @click="copyState">复制</button>
      </div>
      <pre>{{ stateJson }}</pre>
    </details>
  </section>
</template>
