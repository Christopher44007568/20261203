<script setup lang="ts">
import type { TagSelectorApi } from '../composables/useTagSelector';
import TagTreeNode from './TagTreeNode.vue';

defineProps<{
  selector: TagSelectorApi;
}>();
</script>

<template>
  <ul class="tag-tree">
    <TagTreeNode
      v-for="root in selector.roots"
      :key="root.id"
      :node="root"
      :depth="0"
      :selector="selector"
    />
  </ul>
</template>
