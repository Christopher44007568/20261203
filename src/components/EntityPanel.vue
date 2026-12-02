<script setup lang="ts">
import { canUndo, selectEntity, simulateUpdate, store, undo } from '../store/console'
</script>

<template>
  <section class="panel">
    <h2>实体 Entities</h2>
    <p class="hint">选择一个实体并模拟更新，观察失效范围。</p>
    <ul class="entity-list">
      <li
        v-for="e in store.entities"
        :key="e.id"
        :class="{ selected: store.selectedEntity === e.id }"
        @click="selectEntity(e.id)"
      >
        <strong>{{ e.label }}</strong>
        <span>{{ e.description }}</span>
      </li>
    </ul>
    <div class="actions">
      <button
        class="primary"
        :disabled="!store.selectedEntity"
        @click="store.selectedEntity && simulateUpdate(store.selectedEntity)"
      >
        模拟更新
      </button>
      <button :disabled="!canUndo" @click="undo">撤销一次模拟</button>
    </div>
  </section>
</template>
