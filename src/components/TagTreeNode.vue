<script setup lang="ts">
import { computed } from 'vue';
import type { TagNode } from '../lib/tagTree';
import type { TagSelectorApi } from '../composables/useTagSelector';
import TagCheckbox from './TagCheckbox.vue';

defineOptions({ name: 'TagTreeNode' });

const props = defineProps<{
  node: TagNode;
  depth: number;
  selector: TagSelectorApi;
}>();

const status = computed(() => props.selector.actions.statusOf(props.node.id));
const isChecked = computed(() => status.value.state === 'checked');
const isPartial = computed(() => status.value.state === 'partial');
const isForbidden = computed(() => status.value.policy === 'forbidden');
const isException = computed(() => status.value.policy === 'exception');

function handleToggleSelection(): void {
  props.selector.actions.toggleNode(props.node.id);
}

function handleToggleExpand(): void {
  props.selector.actions.toggleExpanded(props.node.id);
}

function handleToggleForbidden(): void {
  props.selector.actions.togglePolicy(props.node.id, 'forbidden');
}

function handleToggleException(): void {
  props.selector.actions.togglePolicy(props.node.id, 'exception');
}
</script>

<template>
  <li
    class="tag-node"
    :class="{
      'tag-node--forbidden': isForbidden,
      'tag-node--exception': isException,
      'tag-node--partial': isPartial,
    }"
  >
    <div class="tag-node__row" :style="{ '--tree-depth': depth }">
      <button
        v-if="status.hasChildren"
        type="button"
        class="tag-node__caret"
        :aria-expanded="status.expanded"
        :aria-label="`${status.expanded ? '折叠' : '展开'}「${node.label}」`"
        @click="handleToggleExpand"
      >
        <svg viewBox="0 0 16 16" width="14" height="14" aria-hidden="true">
          <path
            d="m6 3.5 4.5 4.5L6 12.5"
            fill="none"
            stroke="currentColor"
            stroke-width="1.8"
            stroke-linecap="round"
            stroke-linejoin="round"
          />
        </svg>
      </button>
      <span v-else class="tag-node__caret-placeholder" aria-hidden="true"></span>

      <TagCheckbox
        :checked="isChecked"
        :indeterminate="isPartial"
        :disabled="isForbidden"
        :ariaLabel="`${isForbidden ? '已禁止选择' : '选择'}标签：${node.label}`"
        @toggle="handleToggleSelection"
      />

      <button
        type="button"
        class="tag-node__name"
        :disabled="isForbidden"
        :title="node.description || node.label"
        @click="handleToggleSelection"
      >
        <span class="tag-node__label">{{ node.label }}</span>
        <span v-if="node.description" class="tag-node__description">{{ node.description }}</span>
      </button>

      <div class="tag-node__aside">
        <span
          class="tag-node__count"
          :title="`子树可选节点 ${status.countableCount} 个，当前选中 ${status.selectedCount} 个`"
        >
          {{ status.countableCount === 0 ? '—' : `${status.selectedCount}/${status.countableCount}` }}
        </span>
        <span v-if="isForbidden" class="policy-badge policy-badge--forbidden">禁止</span>
        <span v-else-if="isException" class="policy-badge policy-badge--exception">例外</span>

        <div class="tag-node__rule-actions">
          <button
            type="button"
            class="rule-button"
            :class="{ 'rule-button--active-forbidden': isForbidden }"
            :aria-pressed="isForbidden"
            title="禁止该标签被选择；再次点击恢复继承"
            @click="handleToggleForbidden"
          >
            禁止
          </button>
          <button
            type="button"
            class="rule-button"
            :class="{ 'rule-button--active-exception': isException }"
            :aria-pressed="isException"
            title="将当前分支锁定为例外，祖先批量操作不会覆盖；再次点击恢复继承"
            @click="handleToggleException"
          >
            例外
          </button>
        </div>
      </div>
    </div>

    <ul v-if="status.hasChildren && status.expanded" class="tag-node__children">
      <TagTreeNode
        v-for="child in node.children"
        :key="child.id"
        :node="child"
        :depth="depth + 1"
        :selector="selector"
      />
    </ul>
  </li>
</template>
