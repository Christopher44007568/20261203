<script setup lang="ts">
import { useResearchStore } from '../stores/research'

const store = useResearchStore()
const state = store.state
</script>

<template>
  <div class="selection-bar" :class="{ visible: state.selectedIds.size > 0 }" role="region" aria-label="已选样本批量操作">
    <div class="selection-count">
      <span class="count-bubble">{{ state.selectedIds.size }}</span>
      已选样本
    </div>
    <span class="bar-divider" aria-hidden="true"></span>
    <button class="btn btn-light btn-sm" type="button" @click="store.openMoveDialog()">
      <span aria-hidden="true">⇄</span> 移动到层
    </button>
    <button class="btn btn-primary btn-sm" type="button" @click="store.openTagDialog()">
      <span aria-hidden="true">🏷️</span> 批量改标签
    </button>
    <button class="btn btn-light btn-sm" type="button" @click="store.clearSelection()">清除选择</button>
  </div>
</template>
