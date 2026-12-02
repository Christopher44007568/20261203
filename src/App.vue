<script setup lang="ts">
import EntityPanel from './components/EntityPanel.vue'
import CacheKeyGrid from './components/CacheKeyGrid.vue'
import ViewPanel from './components/ViewPanel.vue'
import QueuePanel from './components/QueuePanel.vue'
import LogPanel from './components/LogPanel.vue'
import DependencyGraph from './components/DependencyGraph.vue'
</script>

<template>
  <div class="app">
    <header>
      <h1>前端缓存失效控制台</h1>
      <p>可视化缓存键、依赖关系与失效范围；模拟实体更新，观察哪些视图需要刷新。</p>
    </header>
    <main>
      <div class="left">
        <EntityPanel />
        <QueuePanel />
        <LogPanel />
      </div>
      <div class="right">
        <DependencyGraph />
        <CacheKeyGrid />
        <ViewPanel />
      </div>
    </main>
  </div>
</template>
