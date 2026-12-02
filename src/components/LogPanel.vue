<script setup lang="ts">
import { store } from '../store/console'
</script>

<template>
  <section class="panel">
    <h2>事件日志</h2>
    <p v-if="store.logs.length === 0" class="hint">暂无事件。</p>
    <ul class="log">
      <li v-for="entry in store.logs" :key="entry.seq" :class="entry.kind">
        <span class="seq">#{{ entry.seq }}</span>
        {{ entry.text }}
      </li>
    </ul>
  </section>
</template>
