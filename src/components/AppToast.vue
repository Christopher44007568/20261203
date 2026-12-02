<script setup lang="ts">
import { useResearchStore } from '../stores/research'

const store = useResearchStore()
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <div
      v-for="toast in store.state.toasts"
      :key="toast.id"
      class="toast"
      :class="toast.tone"
      role="status"
    >
      <span aria-hidden="true">
        {{ toast.tone === 'success' ? '✓' : toast.tone === 'error' ? '!' : 'ℹ' }}
      </span>
      <span>{{ toast.message }}</span>
      <button type="button" aria-label="关闭提示" @click="store.dismissToast(toast.id)">×</button>
    </div>
  </div>
</template>
