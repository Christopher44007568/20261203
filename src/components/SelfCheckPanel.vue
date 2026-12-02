<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { runCoordinatorSelfCheck, type SelfCheckResult } from '../coordinator/selfCheck'

const results = ref<SelfCheckResult[]>([])
const running = ref(false)

const passCount = computed(() => results.value.filter((item) => item.pass).length)
const allPass = computed(() => results.value.length > 0 && results.value.every((item) => item.pass))

async function runChecks(): Promise<void> {
  running.value = true
  try {
    results.value = await runCoordinatorSelfCheck()
  } finally {
    running.value = false
  }
}

onMounted(() => {
  void runChecks()
})
</script>

<template>
  <section class="card check-card" aria-label="协调器竞态自检">
    <header class="check-head">
      <h3>协调器竞态自检</h3>
      <div style="display: flex; align-items: center; gap: 8px">
        <span
          class="check-summary"
          :class="running ? 'running' : allPass ? 'all-pass' : 'has-fail'"
        >
          {{ running ? '运行中…' : `${passCount}/${results.length} 通过` }}
        </span>
        <button type="button" class="btn btn-sm" :disabled="running" @click="runChecks">
          {{ running ? '自检中' : '重新自检' }}
        </button>
      </div>
    </header>
    <div class="check-list">
      <div v-for="item in results" :key="item.id" class="check-item">
        <span
          class="check-icon"
          :class="running && results.length === 0 ? 'pending' : item.pass ? 'pass' : 'fail'"
          aria-hidden="true"
        >
          {{ item.pass ? '✓' : '✕' }}
        </span>
        <div class="check-body">
          <div class="check-name">{{ item.name }}</div>
          <div class="check-detail">{{ item.detail || (running ? '正在构造确定性竞态场景…' : '') }}</div>
        </div>
      </div>
      <div v-if="running && results.length === 0" class="check-item">
        <span class="check-icon pending" aria-hidden="true">…</span>
        <div class="check-body">
          <div class="check-name">正在运行 6 个确定性竞态场景</div>
          <div class="check-detail">使用 Deferred 请求手动控制响应顺序，不依赖真实网络</div>
        </div>
      </div>
    </div>
  </section>
</template>
