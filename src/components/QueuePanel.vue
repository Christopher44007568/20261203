<script setup lang="ts">
import { queueEmpty, refreshNext, store, viewName } from '../store/console'
</script>

<template>
  <section class="panel">
    <h2>加载队列 Refresh Queue</h2>
    <p v-if="queueEmpty" class="hint">队列为空。</p>
    <ol v-else class="queue">
      <li v-for="item in store.queue" :key="item.viewId">
        <strong>{{ viewName(item.viewId) }}</strong>
        <span class="small">原因: {{ item.reason.join(', ') }}</span>
      </li>
    </ol>
    <button :disabled="queueEmpty" @click="refreshNext">刷新下一个</button>
  </section>
</template>
