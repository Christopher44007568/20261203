<script setup lang="ts">
import { store } from '../store/console'

const stateText: Record<string, string> = {
  idle: '空闲',
  stale: '待刷新',
  refreshing: '刷新中',
  fresh: '已刷新',
}
</script>

<template>
  <section class="panel">
    <h2>视图 Views</h2>
    <ul class="view-list">
      <li
        v-for="v in store.views"
        :key="v.id"
        :class="['state-' + v.state, { affected: store.lastAffectedViews.has(v.id) }]"
      >
        <div class="row">
          <strong>{{ v.name }}</strong>
          <span class="badge" :class="v.state">{{ stateText[v.state] }}</span>
        </div>
        <div class="row small">
          订阅: <code v-for="k in v.keys" :key="k">{{ k.replace('k-', '') }}</code>
        </div>
        <div v-if="v.staleBy.length" class="row small stale-mark">
          依赖标记: 因 {{ v.staleBy.join(', ') }} 失效而待刷新
        </div>
      </li>
    </ul>
  </section>
</template>
