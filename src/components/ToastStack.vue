<script setup lang="ts">
import type { Toast } from '../composables/usePaginationController'

defineProps<{ toasts: Toast[] }>()
const emit = defineEmits<{ (e: 'dismiss', id: number): void }>()
</script>

<template>
  <div class="toast-stack" aria-live="polite">
    <TransitionGroup name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast"
        :class="toast.tone"
        role="status"
      >
        <span class="toast-icon" aria-hidden="true">↩</span>
        <div class="toast-body">
          <strong>{{ toast.title }}</strong>
          <p>{{ toast.detail }}</p>
        </div>
        <button
          type="button"
          class="toast-close"
          :aria-label="`关闭通知：${toast.title}`"
          @click="emit('dismiss', toast.id)"
        >
          ✕
        </button>
      </div>
    </TransitionGroup>
  </div>
</template>

<style scoped>
.toast-stack {
  position: fixed;
  top: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 60;
  display: flex;
  flex-direction: column;
  gap: 10px;
  width: min(620px, calc(100vw - 32px));
  pointer-events: none;
}

.toast {
  pointer-events: auto;
  display: flex;
  align-items: flex-start;
  gap: 12px;
  background: #1d2739;
  color: #f4f7fc;
  border-radius: 14px;
  padding: 14px 16px;
  box-shadow: 0 16px 44px rgba(10, 22, 48, 0.35);
}

.toast.warn {
  background: #202c42;
  outline: 1px solid rgba(255, 176, 76, 0.4);
}

.toast-icon {
  color: #7db0ff;
  font-size: 18px;
  line-height: 1.4;
}

.toast-body {
  flex: 1;
}

.toast-body strong {
  display: block;
  margin-bottom: 2px;
}

.toast-body p {
  margin: 0;
  color: #c6d0e2;
  font-size: 13px;
}

.toast-close {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.12);
  color: #fff;
  font-size: 12px;
  flex: none;
}

.toast-enter-active,
.toast-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-14px);
}
</style>
