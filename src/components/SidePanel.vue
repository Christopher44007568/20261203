<script setup lang="ts">
defineProps<{
  recordCount: number
  selectionCount: number
  bytesUsed: number
}>()

const emit = defineEmits<{
  (e: 'shrink'): void
  (e: 'restore'): void
  (e: 'copy-url'): void
}>()

function formatKb(bytes: number): string {
  return (bytes / 1024).toFixed(1)
}
</script>

<template>
  <aside class="card side-panel" aria-label="本地数据与持久化">
    <header class="panel-head">
      <h2>本地数据与持久化</h2>
      <span class="live-dot" title="localStorage 已启用"></span>
    </header>

    <div class="stat-grid">
      <div class="stat-box">
        <span class="stat-label">样例记录</span>
        <strong class="stat-value">{{ recordCount }}</strong>
      </div>
      <div class="stat-box">
        <span class="stat-label">已选保留</span>
        <strong class="stat-value">{{ selectionCount }}</strong>
      </div>
      <div class="stat-box">
        <span class="stat-label">本地占用</span>
        <strong class="stat-value">{{ formatKb(bytesUsed) }} KB</strong>
      </div>
    </div>

    <div class="panel-actions">
      <button type="button" class="btn btn-ghost wide" @click="emit('shrink')">
        模拟结果缩减（删 55%）
      </button>
      <button type="button" class="btn btn-ghost wide" @click="emit('restore')">
        恢复初始样例数据
      </button>
      <button type="button" class="link-btn" @click="emit('copy-url')">复制当前 URL</button>
    </div>

    <div class="rules">
      <h3>联动规则</h3>
      <ul>
        <li>
          页码、页大小、关键词、筛选、排序、总数模式全部写入 URL（<code>p / s / q / cat / st /
          pr / sort / m</code>）。
        </li>
        <li>翻页与筛选进入历史栈，浏览器后退 / 前进恢复整组状态；刷新后从 URL + localStorage 还原。</li>
        <li>
          选择以 id 集合随 <code>pager-lab:state:v1</code> 持久化，跨页、跨筛选保留。
        </li>
        <li>结果缩减导致页码越界时，自动钳制 / 二分回收到最后有效页，并把焦点移回该页码按钮。</li>
        <li>未知总数模式仅返回 <code>hasNext</code>；越界跳转触发空页探测与二分回收。</li>
      </ul>
    </div>
  </aside>
</template>

<style scoped>
.side-panel {
  padding: 20px;
  display: flex;
  flex-direction: column;
  gap: 16px;
  position: sticky;
  top: 16px;
}

.panel-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.panel-head h2 {
  margin: 0;
  font-size: 17px;
}

.live-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--ok);
  box-shadow: 0 0 0 4px rgba(24, 169, 87, 0.15);
}

.stat-grid {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 10px;
}

.stat-box {
  border: 1px solid var(--line);
  border-radius: var(--radius-sm);
  padding: 12px 8px;
  text-align: center;
  background: #fbfcfe;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.stat-label {
  font-size: 12px;
  color: var(--ink-faint);
  font-weight: 600;
}

.stat-value {
  font-size: 20px;
  color: var(--ink);
}

.panel-actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.wide {
  width: 100%;
}

.link-btn {
  font-weight: 700;
  color: var(--ink);
  text-decoration: underline;
  text-underline-offset: 4px;
  padding: 4px;
}

.link-btn:hover {
  color: var(--primary-ink);
}

.rules {
  border-top: 1px dashed var(--line);
  padding-top: 14px;
}

.rules h3 {
  margin: 0 0 8px;
  font-size: 14px;
}

.rules ul {
  margin: 0;
  padding-left: 18px;
  display: flex;
  flex-direction: column;
  gap: 8px;
  color: var(--ink-soft);
  font-size: 12.5px;
}

.rules code {
  background: #f2f5fb;
  border-radius: 5px;
  padding: 1px 5px;
  color: var(--primary-ink);
  font-size: 11.5px;
}

@media (max-width: 1100px) {
  .side-panel {
    position: static;
  }
}
</style>
