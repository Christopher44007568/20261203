<script setup lang="ts">
import { store } from '../store/console'

function depLabel(id: string): string {
  return store.entities.find((e) => e.id === id)?.label.split(' ')[0] ?? id
}
</script>

<template>
  <section class="panel">
    <h2>缓存键 Cache Keys</h2>
    <table>
      <thead>
        <tr>
          <th>键</th>
          <th>依赖实体</th>
          <th>共享</th>
          <th>状态</th>
          <th>失效次数</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="k in store.keys"
          :key="k.id"
          :class="{ invalidated: k.state === 'invalidated', flash: store.lastInvalidated.has(k.id) }"
        >
          <td><code>{{ k.name }}</code></td>
          <td>
            <span v-for="d in k.deps" :key="d" class="tag">{{ depLabel(d) }}</span>
          </td>
          <td>{{ k.shared ? '共享' : '独占' }}</td>
          <td>
            <span class="badge" :class="k.state">
              {{ k.state === 'fresh' ? '有效' : '已失效' }}
            </span>
          </td>
          <td>{{ k.hitCount }}</td>
        </tr>
      </tbody>
    </table>
  </section>
</template>
