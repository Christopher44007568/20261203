<script setup lang="ts">
import { computed } from 'vue'
import type { RecordItem } from '../types'

const props = defineProps<{
  selectedItems: RecordItem[]
  onlySelected: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-only-selected'): void
  (e: 'export-csv'): void
  (e: 'remove-selected'): void
  (e: 'clear'): void
  (e: 'drop-one', id: string): void
}>()

const chips = computed(() => props.selectedItems.slice(0, 4))
const overflow = computed(() => Math.max(0, props.selectedItems.length - chips.value.length))
</script>

<template>
  <Transition name="dock">
    <div v-if="selectedItems.length" class="dock card" role="region" aria-label="跨页选择操作坞">
      <div class="dock-count">
        <span class="count-badge">{{ selectedItems.length }}</span>
        <span>项已跨页保留</span>
      </div>

      <div class="dock-chips">
        <span v-for="item in chips" :key="item.id" class="chip">
          {{ item.title.length > 14 ? `${item.title.slice(0, 14)}…` : item.title }}
          <button
            type="button"
            class="chip-x"
            :aria-label="`移除选择 ${item.id}`"
            @click="emit('drop-one', item.id)"
          >
            ✕
          </button>
        </span>
        <span v-if="overflow" class="chip-overflow">+{{ overflow }} 项</span>
      </div>

      <div class="dock-actions">
        <button type="button" class="btn btn-ghost dock-btn" @click="emit('toggle-only-selected')">
          {{ onlySelected ? '查看全部' : '仅看已选' }}
        </button>
        <button type="button" class="btn btn-ghost dock-btn" @click="emit('export-csv')">
          导出 CSV
        </button>
        <button type="button" class="btn btn-danger dock-btn" @click="emit('remove-selected')">
          删除选中
        </button>
        <button type="button" class="link-clear" @click="emit('clear')">清除</button>
      </div>
    </div>
  </Transition>
</template>

<style scoped>
.dock {
  position: fixed;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  max-width: min(1080px, calc(100vw - 32px));
  width: 100%;
  padding: 12px 16px;
  display: flex;
  align-items: center;
  gap: 14px;
  box-shadow: 0 14px 40px rgba(20, 42, 90, 0.22);
  z-index: 40;
  flex-wrap: wrap;
}

.dock-count {
  display: flex;
  align-items: center;
  gap: 8px;
  font-weight: 700;
  white-space: nowrap;
}

.count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 28px;
  height: 28px;
  padding: 0 8px;
  border-radius: 999px;
  background: var(--primary);
  color: #fff;
}

.dock-chips {
  display: flex;
  gap: 8px;
  flex: 1;
  min-width: 180px;
  flex-wrap: wrap;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 5px 8px 5px 12px;
  background: #f2f5fb;
  border-radius: 999px;
  font-size: 12.5px;
  color: var(--ink-soft);
  max-width: 240px;
}

.chip-x {
  width: 20px;
  height: 20px;
  border-radius: 50%;
  background: #dde3ee;
  font-size: 10px;
  color: var(--ink-soft);
  flex: none;
}

.chip-overflow {
  align-self: center;
  font-size: 12px;
  color: var(--ink-faint);
  font-weight: 700;
}

.dock-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-wrap: wrap;
}

.dock-btn {
  height: 36px;
  padding: 0 14px;
}

.link-clear {
  font-weight: 700;
  color: var(--ink-soft);
  padding: 6px 8px;
}

.link-clear:hover {
  color: var(--danger);
}

.dock-enter-active,
.dock-leave-active {
  transition:
    opacity 0.22s ease,
    transform 0.22s ease;
}

.dock-enter-from,
.dock-leave-to {
  opacity: 0;
  transform: translate(-50%, 18px);
}

@media (max-width: 900px) {
  .dock {
    bottom: 10px;
    gap: 10px;
    padding: 10px 12px;
  }

  .dock-chips {
    order: 3;
    width: 100%;
    min-width: 0;
  }
}
</style>
