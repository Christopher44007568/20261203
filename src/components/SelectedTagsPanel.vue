<script setup lang="ts">
import { computed } from 'vue';
import type { TagSelectorApi } from '../composables/useTagSelector';

const props = defineProps<{
  selector: TagSelectorApi;
}>();

interface SelectedTagView {
  id: string;
  label: string;
  path: string;
}

const selectedTags = computed<SelectedTagView[]>(() =>
  props.selector.fullyCheckedIds.value.map((id) => {
    const node = props.selector.index.nodes.get(id);
    if (!node) return { id, label: id, path: id };

    const pathParts: string[] = [];
    let currentId: string | null = id;
    while (currentId) {
      const current = props.selector.index.nodes.get(currentId);
      if (!current) break;
      pathParts.unshift(current.label);
      currentId = props.selector.index.parentById.get(currentId) ?? null;
    }

    return { id, label: node.label, path: pathParts.join(' / ') };
  }),
);

function removeTag(id: string): void {
  props.selector.actions.toggleNode(id);
}

function clearAll(): void {
  props.selector.actions.clearSelection();
}
</script>

<template>
  <section class="panel">
    <header class="panel__header">
      <div>
        <h2>选择结果</h2>
        <p>完全选中的标签会进入输出；半选父级单独标记</p>
      </div>
      <span class="panel__count">{{ selectedTags.length }}</span>
    </header>

    <div class="stats-grid">
      <div class="stat">
        <span class="stat__value">{{ selector.selectedCount.value }}</span>
        <span class="stat__label">完全选中</span>
      </div>
      <div class="stat stat--partial">
        <span class="stat__value">{{ selector.partialCount.value }}</span>
        <span class="stat__label">半选父级</span>
      </div>
      <div class="stat">
        <span class="stat__value">{{ selector.totalTags }}</span>
        <span class="stat__label">标签总数</span>
      </div>
    </div>

    <div class="selected-list">
      <p v-if="selectedTags.length === 0" class="empty-state">
        尚未选择标签。点击树中复选框，或使用“全选可选标签”。
      </p>
      <ul v-else class="selected-chips">
        <li v-for="tag in selectedTags" :key="tag.id" class="selected-chip" :title="tag.path">
          <span class="selected-chip__label">{{ tag.label }}</span>
          <button
            type="button"
            class="selected-chip__remove"
            :aria-label="`移除标签 ${tag.label}`"
            @click="removeTag(tag.id)"
          >
            ×
          </button>
        </li>
      </ul>
    </div>

    <button type="button" class="button button--ghost button--full" :disabled="selectedTags.length === 0" @click="clearAll">
      清空选择
    </button>
  </section>
</template>
