<script setup lang="ts">
import type { RecordItem } from '../types'

defineProps<{
  items: RecordItem[]
  loading: boolean
  selectedIds: Set<string>
  allOnPageSelected: boolean
  unknownTotal: boolean
}>()

const emit = defineEmits<{
  (e: 'toggle-row', id: string): void
  (e: 'toggle-page'): void
}>()

function formatTime(iso: string): string {
  const date = new Date(iso)
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  const hh = String(date.getHours()).padStart(2, '0')
  const mi = String(date.getMinutes()).padStart(2, '0')
  return `${mm}/${dd} ${hh}:${mi}`
}

function formatAmount(amount: number): string {
  return `¥${amount.toLocaleString('zh-CN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}
</script>

<template>
  <section class="card record-list" aria-label="记录列表">
    <div v-if="loading" class="loading-state" aria-live="polite">
      <span class="spinner"></span>
      <p>正在从本地数据仓库读取本页数据…</p>
    </div>

    <template v-else-if="items.length">
      <table class="record-table">
        <thead>
          <tr>
            <th class="col-check">
              <input
                type="checkbox"
                class="checkbox"
                :checked="allOnPageSelected"
                :aria-label="allOnPageSelected ? '取消本页全选' : '选择本页全部'"
                @change="emit('toggle-page')"
              />
            </th>
            <th>编号</th>
            <th>标题 / 标签</th>
            <th>分类</th>
            <th>状态</th>
            <th>优先级</th>
            <th>负责人</th>
            <th>更新时间</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="item in items"
            :key="item.id"
            :class="{ selected: selectedIds.has(item.id) }"
          >
            <td class="col-check">
              <input
                type="checkbox"
                class="checkbox"
                :checked="selectedIds.has(item.id)"
                :aria-label="`选择 ${item.id}`"
                @change="emit('toggle-row', item.id)"
              />
            </td>
            <td class="mono">{{ item.id }}</td>
            <td>
              <div class="title-cell">{{ item.title }}</div>
              <div class="tag-row">
                <span v-for="tag in item.tags" :key="tag" class="tag">#{{ tag }}</span>
              </div>
            </td>
            <td><span class="pill pill-cat">{{ item.category }}</span></td>
            <td><span class="pill" :class="`pill-st-${item.status}`">{{ item.status }}</span></td>
            <td><span class="pill" :class="`pill-pr-${item.priority}`">{{ item.priority }}</span></td>
            <td>{{ item.owner }}</td>
            <td class="mono soft">{{ formatTime(item.updatedAt) }}</td>
          </tr>
        </tbody>
      </table>

      <div class="record-cards">
        <article
          v-for="item in items"
          :key="item.id"
          class="record-card"
          :class="{ selected: selectedIds.has(item.id) }"
        >
          <label class="card-check">
            <input
              type="checkbox"
              class="checkbox"
              :checked="selectedIds.has(item.id)"
              @change="emit('toggle-row', item.id)"
            />
            <span class="mono">{{ item.id }}</span>
          </label>
          <span class="pill" :class="`pill-st-${item.status}`">{{ item.status }}</span>
          <h3 class="card-title">{{ item.title }}</h3>
          <div class="card-meta">
            <span class="pill pill-cat">{{ item.category }}</span>
            <span class="pill" :class="`pill-pr-${item.priority}`">{{ item.priority }}</span>
            <span class="card-owner">{{ item.owner }}</span>
          </div>
          <div class="tag-row">
            <span v-for="tag in item.tags" :key="tag" class="tag">#{{ tag }}</span>
          </div>
          <div class="card-foot">
            <span class="mono soft">{{ formatTime(item.updatedAt) }}</span>
            <strong class="amount">{{ formatAmount(item.amount) }}</strong>
          </div>
        </article>
      </div>
    </template>

    <div v-else class="empty-state" aria-live="polite">
      <div class="empty-icon">🗂️</div>
      <h3>当前条件下没有可展示的记录</h3>
      <p v-if="unknownTotal">
        未知总数模式下空页会触发探测；如由筛选或数据缩减导致，请重置筛选或恢复样例数据。
      </p>
      <p v-else>尝试放宽关键词、分类、状态或优先级条件。</p>
    </div>
  </section>
</template>

<style scoped>
.record-list {
  overflow: hidden;
}

.record-table {
  width: 100%;
  border-collapse: collapse;
}

.record-table th,
.record-table td {
  padding: 14px 16px;
  text-align: left;
  border-bottom: 1px solid var(--line);
  white-space: nowrap;
}

.record-table th {
  background: #f8fafd;
  color: var(--ink-soft);
  font-size: 13px;
  font-weight: 700;
}

.record-table tbody tr {
  transition: background 0.15s;
}

.record-table tbody tr:hover {
  background: #f7faff;
}

.record-table tbody tr.selected {
  background: var(--primary-soft);
}

.col-check {
  width: 48px;
  text-align: center !important;
}

.mono {
  font-variant-numeric: tabular-nums;
  font-weight: 600;
  color: var(--ink-soft);
}

.soft {
  color: var(--ink-faint);
  font-weight: 500;
}

.title-cell {
  font-weight: 700;
  color: var(--ink);
  margin-bottom: 4px;
}

.tag-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.tag {
  font-size: 12px;
  color: var(--ink-faint);
}

.record-cards {
  display: none;
}

.loading-state,
.empty-state {
  padding: 56px 24px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  text-align: center;
  color: var(--ink-soft);
}

.empty-icon {
  font-size: 40px;
}

.empty-state h3 {
  margin: 4px 0 0;
  color: var(--ink);
}

.empty-state p {
  margin: 0;
  max-width: 460px;
}

@media (max-width: 900px) {
  .record-table {
    display: none;
  }

  .record-cards {
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 12px;
  }

  .record-card {
    border: 1px solid var(--line);
    border-radius: var(--radius-sm);
    padding: 14px;
    display: flex;
  flex-direction: column;
    gap: 10px;
    background: #fcfdff;
  }

  .record-card.selected {
    border-color: var(--primary);
    background: var(--primary-soft);
  }

  .card-check {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .card-title {
    margin: 0;
    font-size: 16px;
  }

  .card-meta {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .card-owner {
    margin-left: auto;
    font-weight: 700;
    color: var(--ink-soft);
  }

  .card-foot {
    display: flex;
    justify-content: space-between;
    align-items: center;
    border-top: 1px dashed var(--line);
    padding-top: 10px;
  }

  .amount {
    color: var(--ink);
  }
}
</style>
