<script setup lang="ts">
import { store } from '../core/store';
import Icon from './Icon.vue';
import type { IconName } from '../types';

const iconFor = (type: 'success' | 'error' | 'info'): IconName => {
  if (type === 'success') return 'check';
  if (type === 'error') return 'warning';
  return 'info';
};
</script>

<template>
  <div class="toast-stack" aria-live="polite" data-testid="toast-stack">
    <div
      v-for="toast in store.state.toasts"
      :key="toast.id"
      class="toast"
      :class="`toast--${toast.type}`"
      data-testid="toast"
      :data-type="toast.type"
    >
      <span class="toast-icon" :class="`toast-icon--${toast.type}`">
        <Icon :name="iconFor(toast.type)" :size="16" />
      </span>
      <span>{{ toast.text }}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="关闭提示"
        data-testid="toast-close"
        @click="store.dismissToast(toast.id)"
      >
        <Icon name="close" :size="13" />
      </button>
    </div>
  </div>
</template>
