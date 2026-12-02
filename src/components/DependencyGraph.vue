<script setup lang="ts">
import { computed } from 'vue'
import { store } from '../store/console'

const COL_X = { entity: 90, key: 420, view: 760 }
const NODE_W = 170
const NODE_H = 30
const TOP = 30

function layout<T extends { id: string }>(items: T[]) {
  const gap = 14
  const map = new Map<string, { x: number; y: number }>()
  items.forEach((item, i) => {
    map.set(item.id, { x: 0, y: TOP + i * (NODE_H + gap) })
  })
  return map
}

const entityPos = computed(() => layout(store.entities))
const keyPos = computed(() => layout(store.keys))
const viewPos = computed(() => layout(store.views))

const height = computed(() => {
  const maxLen = Math.max(store.entities.length, store.keys.length, store.views.length)
  return TOP * 2 + maxLen * (NODE_H + 14)
})

interface Edge {
  id: string
  d: string
  active: boolean
}

function edge(x1: number, y1: number, x2: number, y2: number): string {
  const mx = (x1 + x2) / 2
  return `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`
}

const edges = computed<Edge[]>(() => {
  const list: Edge[] = []
  for (const key of store.keys) {
    const kp = keyPos.value.get(key.id)!
    for (const dep of key.deps) {
      const ep = entityPos.value.get(dep)!
      list.push({
        id: `e-${dep}-${key.id}`,
        d: edge(
          COL_X.entity + NODE_W / 2,
          ep.y + NODE_H / 2,
          COL_X.key - NODE_W / 2,
          kp.y + NODE_H / 2,
        ),
        active: store.lastInvalidated.has(key.id) && store.selectedEntity === dep,
      })
    }
    for (const view of store.views) {
      if (!view.keys.includes(key.id)) continue
      const vp = viewPos.value.get(view.id)!
      list.push({
        id: `k-${key.id}-${view.id}`,
        d: edge(
          COL_X.key + NODE_W / 2,
          kp.y + NODE_H / 2,
          COL_X.view - NODE_W / 2,
          vp.y + NODE_H / 2,
        ),
        active: store.lastInvalidated.has(key.id) && store.lastAffectedViews.has(view.id),
      })
    }
  }
  return list
})

function keyClass(id: string) {
  return {
    invalidated: store.keys.find((k) => k.id === id)?.state === 'invalidated',
    flash: store.lastInvalidated.has(id),
  }
}

function viewClass(id: string) {
  return { flash: store.lastAffectedViews.has(id) }
}
</script>

<template>
  <section class="panel graph-panel">
    <h2>依赖关系图</h2>
    <svg :width="900" :height="height" class="graph">
      <path
        v-for="e in edges"
        :key="e.id"
        :d="e.d"
        class="edge"
        :class="{ active: e.active }"
        fill="none"
      />
      <g v-for="e in store.entities" :key="e.id">
        <rect
          :x="COL_X.entity - NODE_W / 2"
          :y="entityPos.get(e.id)!.y"
          :width="NODE_W"
          :height="NODE_H"
          rx="6"
          class="node entity"
          :class="{ selected: store.selectedEntity === e.id }"
        />
        <text
          :x="COL_X.entity"
          :y="entityPos.get(e.id)!.y + NODE_H / 2 + 4"
          text-anchor="middle"
        >
          {{ e.label }}
        </text>
      </g>
      <g v-for="k in store.keys" :key="k.id">
        <rect
          :x="COL_X.key - NODE_W / 2"
          :y="keyPos.get(k.id)!.y"
          :width="NODE_W"
          :height="NODE_H"
          rx="6"
          class="node key"
          :class="keyClass(k.id)"
        />
        <text
          :x="COL_X.key"
          :y="keyPos.get(k.id)!.y + NODE_H / 2 + 4"
          text-anchor="middle"
        >
          {{ k.name }}{{ k.shared ? ' ⇄' : '' }}
        </text>
      </g>
      <g v-for="v in store.views" :key="v.id">
        <rect
          :x="COL_X.view - NODE_W / 2"
          :y="viewPos.get(v.id)!.y"
          :width="NODE_W"
          :height="NODE_H"
          rx="6"
          class="node view"
          :class="viewClass(v.id)"
        />
        <text
          :x="COL_X.view"
          :y="viewPos.get(v.id)!.y + NODE_H / 2 + 4"
          text-anchor="middle"
        >
          {{ v.name.split(' ')[0] }}
        </text>
      </g>
    </svg>
    <p class="hint">实体 → 缓存键 → 视图。红色高亮为最近一次模拟的失效传播路径；⇄ 表示共享缓存键。</p>
  </section>
</template>
