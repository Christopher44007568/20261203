<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue'
import {
  ArrowRight,
  Check,
  GitCompareArrows,
  MoveLeft,
  X,
} from 'lucide-vue-next'
import {
  describeFilters,
  diffFilters,
  filterFieldLabel,
  filterValueLabel,
} from '@/lib/filterHistory'
import type { FilterKey, HistoryEntry } from '@/types'

const props = defineProps<{
  open: boolean
  entries: [HistoryEntry, HistoryEntry] | null
}>()

const emit = defineEmits<{
  close: []
  navigate: [entry: HistoryEntry]
}>()

const differences = computed(() => {
  if (!props.entries) return []
  return diffFilters(props.entries[0].filters, props.entries[1].filters)
})

const allFields: FilterKey[] = [
  'query',
  'category',
  'style',
  'onlyFavorites',
  'sort',
]

const differentKeys = computed(
  () => new Set(differences.value.map((difference) => difference.key)),
)

const sameCount = computed(
  () => allFields.length - differentKeys.value.size,
)

function formatTimestamp(timestamp: number): string {
  return new Date(timestamp).toLocaleString('zh-CN', {
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

function handleEscape(event: KeyboardEvent): void {
  if (event.key === 'Escape' && props.open) emit('close')
}

onMounted(() => window.addEventListener('keydown', handleEscape))
onBeforeUnmount(() => window.removeEventListener('keydown', handleEscape))
</script>

<template>
  <Teleport to="body">
    <Transition name="compare">
      <div v-if="open && entries" class="compare-layer">
        <button
          class="compare-backdrop"
          type="button"
          aria-label="关闭对比"
          @click="$emit('close')"
        ></button>

        <section
          class="compare-dialog"
          role="dialog"
          aria-modal="true"
          aria-labelledby="compare-title"
        >
          <header class="compare-header">
            <div class="compare-heading">
              <span class="compare-icon"><GitCompareArrows :size="19" /></span>
              <div>
                <span class="eyebrow">HISTORY COMPARISON</span>
                <h2 id="compare-title">对比浏览入口</h2>
              </div>
            </div>
            <button
              class="icon-button"
              type="button"
              aria-label="关闭对比"
              @click="$emit('close')"
            >
              <X :size="17" />
            </button>
          </header>

          <div class="compare-summary">
            <div class="summary-card entry-a">
              <span class="entry-letter">A</span>
              <div class="summary-copy">
                <strong>{{ describeFilters(entries[0].filters) }}</strong>
                <span>{{ formatTimestamp(entries[0].updatedAt) }}</span>
              </div>
              <div class="summary-count">
                <strong>{{ entries[0].resultCount }}</strong>
                <small>结果</small>
              </div>
              <button
                class="visit-button"
                type="button"
                @click="$emit('navigate', entries[0])"
              >
                前往
                <ArrowRight :size="12" />
              </button>
            </div>

            <div class="compare-center">
              <span><GitCompareArrows :size="15" /></span>
              <small>VS</small>
            </div>

            <div class="summary-card entry-b">
              <span class="entry-letter">B</span>
              <div class="summary-copy">
                <strong>{{ describeFilters(entries[1].filters) }}</strong>
                <span>{{ formatTimestamp(entries[1].updatedAt) }}</span>
              </div>
              <div class="summary-count">
                <strong>{{ entries[1].resultCount }}</strong>
                <small>结果</small>
              </div>
              <button
                class="visit-button"
                type="button"
                @click="$emit('navigate', entries[1])"
              >
                前往
                <ArrowRight :size="12" />
              </button>
            </div>
          </div>

          <div class="diff-heading">
            <div>
              <strong>条件差异</strong>
              <span>{{ differences.length }} 项不同 · {{ sameCount }} 项相同</span>
            </div>
            <span class="diff-legend">
              <i></i>
              高亮为不同条件
            </span>
          </div>

          <div class="diff-table">
            <div
              v-for="key in allFields"
              :key="key"
              class="diff-row"
              :class="{ different: differentKeys.has(key) }"
            >
              <span class="field-label">{{ filterFieldLabel(key) }}</span>
              <span class="field-value">
                {{ filterValueLabel(key, entries[0].filters) }}
              </span>
              <span class="field-status">
                <span v-if="differentKeys.has(key)" class="not-equal">≠</span>
                <Check v-else :size="13" class="equal" />
              </span>
              <span class="field-value">
                {{ filterValueLabel(key, entries[1].filters) }}
              </span>
            </div>
          </div>

          <footer class="compare-footer">
            <p>对比仅查看筛选差异，不会修改当前浏览页面。</p>
            <button
              class="secondary-button"
              type="button"
              @click="$emit('close')"
            >
              <MoveLeft :size="13" />
              返回轨迹
            </button>
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
.compare-layer {
  position: fixed;
  inset: 0;
  z-index: 110;
  display: grid;
  place-items: center;
  padding: 22px;
}

.compare-backdrop {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  padding: 0;
  border: 0;
  background: rgba(24, 29, 25, 0.48);
  cursor: default;
  backdrop-filter: blur(5px);
}

.compare-dialog {
  position: relative;
  z-index: 1;
  width: min(700px, 100%);
  max-height: calc(100vh - 44px);
  overflow-y: auto;
  border: 1px solid rgba(60, 65, 59, 0.16);
  border-radius: 22px;
  background: #faf9f5;
  box-shadow: 0 30px 90px rgba(22, 27, 23, 0.28);
}

.compare-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 22px 24px 19px;
  border-bottom: 1px solid var(--soft-line);
}

.compare-heading {
  display: flex;
  align-items: center;
  gap: 11px;
}

.compare-icon {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 11px;
  color: #fff;
  background: var(--ink);
}

.eyebrow {
  display: block;
  margin-bottom: 2px;
  color: #a2a59f;
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.compare-heading h2 {
  margin: 0;
  font-size: 15px;
  font-weight: 600;
}

.compare-summary {
  display: grid;
  grid-template-columns: 1fr 38px 1fr;
  align-items: stretch;
  gap: 7px;
  padding: 20px 24px 18px;
}

.summary-card {
  position: relative;
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  min-width: 0;
  padding: 14px 13px 42px;
  border: 1px solid var(--soft-line);
  border-radius: 14px;
  background: #fff;
}

.summary-card.entry-a {
  border-top: 3px solid #d6603c;
}

.summary-card.entry-b {
  border-top: 3px solid #657b6d;
}

.entry-letter {
  display: grid;
  place-items: center;
  width: 25px;
  height: 25px;
  border-radius: 50%;
  color: #fff;
  background: var(--accent);
  font-family: Georgia, serif;
  font-size: 12px;
}

.entry-b .entry-letter {
  background: #657b6d;
}

.summary-copy {
  display: flex;
  min-width: 0;
  flex-direction: column;
  gap: 4px;
}

.summary-copy strong {
  overflow: hidden;
  color: #3a403b;
  font-size: 10px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.summary-copy span {
  color: #9b9f99;
  font-size: 8px;
}

.summary-count {
  display: flex;
  align-items: baseline;
  gap: 2px;
  padding-left: 8px;
  border-left: 1px solid var(--soft-line);
}

.summary-count strong {
  font-size: 19px;
  font-weight: 500;
}

.summary-count small {
  color: #9da19a;
  font-size: 7px;
}

.visit-button {
  position: absolute;
  right: 12px;
  bottom: 10px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 4px 7px;
  border: 0;
  border-radius: 6px;
  color: #7f847e;
  background: #f2f1ec;
  font-size: 8px;
  cursor: pointer;
}

.visit-button:hover {
  color: #fff;
  background: var(--ink);
}

.compare-center {
  display: flex;
  align-items: center;
  flex-direction: column;
  justify-content: center;
  gap: 4px;
  color: #a3a69f;
}

.compare-center > span {
  display: grid;
  place-items: center;
  width: 31px;
  height: 31px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: #f5f3ed;
}

.compare-center small {
  font-size: 7px;
  font-weight: 600;
  letter-spacing: 0.1em;
}

.diff-heading {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
  padding: 5px 24px 10px;
}

.diff-heading > div {
  display: flex;
  align-items: baseline;
  gap: 8px;
}

.diff-heading strong {
  font-size: 11px;
}

.diff-heading span {
  color: #999d96;
  font-size: 8px;
}

.diff-legend {
  display: inline-flex;
  align-items: center;
  gap: 4px;
}

.diff-legend i {
  width: 6px;
  height: 6px;
  border-radius: 2px;
  background: #e8b29f;
}

.diff-table {
  margin: 0 24px;
  overflow: hidden;
  border: 1px solid var(--soft-line);
  border-radius: 12px;
}

.diff-row {
  display: grid;
  grid-template-columns: 70px minmax(0, 1fr) 34px minmax(0, 1fr);
  align-items: center;
  min-height: 43px;
  padding: 0 12px;
  border-bottom: 1px solid var(--soft-line);
  background: #fff;
}

.diff-row:last-child {
  border-bottom: 0;
}

.diff-row.different {
  background: #fff9f6;
}

.field-label {
  color: #8c9089;
  font-size: 9px;
}

.field-value {
  overflow: hidden;
  color: #616761;
  font-size: 9px;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.diff-row.different .field-value {
  color: #813e28;
  font-weight: 600;
}

.field-status {
  display: flex;
  justify-content: center;
  color: #aeb1aa;
}

.not-equal {
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  color: #b25232;
  background: #f4ddd3;
  font-size: 10px;
  font-weight: 600;
}

.equal {
  color: #7e9886;
}

.compare-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 17px 24px 21px;
}

.compare-footer p {
  margin: 0;
  color: #9b9e98;
  font-size: 8px;
}

.compare-footer .secondary-button {
  min-height: 34px;
  font-size: 9px;
}

.compare-enter-active,
.compare-leave-active {
  transition: opacity 180ms ease;
}

.compare-enter-active .compare-dialog,
.compare-leave-active .compare-dialog {
  transition:
    transform 240ms cubic-bezier(0.22, 0.8, 0.25, 1),
    opacity 180ms ease;
}

.compare-enter-from,
.compare-leave-to {
  opacity: 0;
}

.compare-enter-from .compare-dialog,
.compare-leave-to .compare-dialog {
  opacity: 0;
  transform: translateY(14px) scale(0.98);
}

@media (max-width: 660px) {
  .compare-layer {
    align-items: end;
    padding: 0;
  }

  .compare-dialog {
    max-height: 92vh;
    border-radius: 20px 20px 0 0;
  }

  .compare-header,
  .compare-summary {
    padding-right: 16px;
    padding-left: 16px;
  }

  .compare-summary {
    grid-template-columns: 1fr;
  }

  .compare-center {
    flex-direction: row;
  }

  .compare-center > span {
    width: 25px;
    height: 25px;
  }

  .diff-heading {
    padding-right: 16px;
    padding-left: 16px;
  }

  .diff-legend {
    display: none;
  }

  .diff-table {
    margin: 0 16px;
  }

  .diff-row {
    grid-template-columns: 55px minmax(0, 1fr) 26px minmax(0, 1fr);
    padding: 0 9px;
  }

  .compare-footer {
    padding: 14px 16px 18px;
  }

  .compare-footer p {
    max-width: 180px;
  }
}
</style>

