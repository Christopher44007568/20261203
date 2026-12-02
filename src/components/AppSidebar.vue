<script setup lang="ts">
import {
  ArrowUpRight,
  Clock3,
  Compass,
  History,
  Layers3,
  Sparkles,
} from 'lucide-vue-next'

defineProps<{
  total: number
  currentSummary: string
}>()

defineEmits<{
  openHistory: []
}>()

const weekBars = [38, 56, 44, 78, 62, 88, 52]
</script>

<template>
  <aside class="sidebar">
    <div class="brand">
      <span class="brand-mark">
        <Compass :size="20" :stroke-width="1.8" />
      </span>
      <span class="brand-copy">
        <strong>拾迹</strong>
        <small>FILTER TRAIL</small>
      </span>
    </div>

    <nav class="nav" aria-label="主导航">
      <button class="nav-item is-active" type="button">
        <Sparkles :size="18" :stroke-width="1.8" />
        <span>灵感浏览</span>
        <span class="nav-dot"></span>
      </button>
      <button class="nav-item" type="button" @click="$emit('openHistory')">
        <History :size="18" :stroke-width="1.8" />
        <span>浏览历史</span>
        <span class="nav-count">{{ total }}</span>
      </button>
    </nav>

    <div class="sidebar-label">当前路径</div>
    <div class="current-path">
      <Layers3 :size="16" :stroke-width="1.8" />
      <span>{{ currentSummary }}</span>
    </div>

    <div class="week-card">
      <div class="week-heading">
        <div>
          <small>本周探索</small>
          <strong>{{ Math.max(total, 4) }} 条轨迹</strong>
        </div>
        <span class="week-badge">
          <ArrowUpRight :size="13" />
          18%
        </span>
      </div>
      <div class="bars" aria-hidden="true">
        <span
          v-for="(height, index) in weekBars"
          :key="index"
          :style="{ height: `${height}%` }"
          :class="{ today: index === 5 }"
        ></span>
      </div>
      <div class="bar-labels">
        <span>一</span><span>二</span><span>三</span><span>四</span
        ><span>五</span><span>六</span><span>日</span>
      </div>
    </div>

    <div class="sidebar-spacer"></div>

    <div class="tip-card">
      <span class="tip-icon"><Clock3 :size="16" /></span>
      <div>
        <strong>自动记录已开启</strong>
        <p>筛选变化会合并为合理的浏览节点。</p>
      </div>
    </div>

    <div class="profile">
      <span class="avatar">Y</span>
      <div class="profile-copy">
        <strong>Yuki Chen</strong>
        <small>独立设计师</small>
      </div>
      <button class="profile-more" type="button" aria-label="个人菜单">···</button>
    </div>
  </aside>
</template>

<style scoped>
.sidebar {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  width: 238px;
  height: 100vh;
  padding: 30px 22px 22px;
  border-right: 1px solid rgba(58, 63, 58, 0.09);
  background: rgba(249, 248, 244, 0.72);
  backdrop-filter: blur(18px);
}

.brand {
  display: flex;
  align-items: center;
  gap: 11px;
  padding: 0 8px;
}

.brand-mark {
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  border-radius: 12px;
  color: #fff;
  background: var(--ink);
  transform: rotate(-4deg);
}

.brand-mark svg {
  transform: rotate(4deg);
}

.brand-copy {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.brand-copy strong {
  font-size: 19px;
  font-weight: 700;
  letter-spacing: 0.08em;
}

.brand-copy small {
  color: #92968f;
  font-size: 8px;
  font-weight: 600;
  letter-spacing: 0.2em;
}

.nav {
  display: flex;
  flex-direction: column;
  gap: 5px;
  margin-top: 42px;
}

.nav-item {
  display: flex;
  align-items: center;
  gap: 11px;
  width: 100%;
  padding: 11px 12px;
  border: 0;
  border-radius: 10px;
  color: #737973;
  background: transparent;
  font-size: 13px;
  text-align: left;
  cursor: pointer;
}

.nav-item:hover {
  color: var(--ink);
  background: rgba(226, 225, 216, 0.5);
}

.nav-item.is-active {
  color: var(--ink);
  background: #eae7df;
  font-weight: 600;
}

.nav-item.is-active svg {
  color: var(--accent);
}

.nav-item span:nth-child(2) {
  flex: 1;
}

.nav-dot {
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--accent);
}

.nav-count {
  min-width: 20px;
  padding: 2px 6px;
  border-radius: 999px;
  color: #737973;
  background: #e1dfd7;
  font-size: 9px;
  font-weight: 600;
  text-align: center;
}

.sidebar-label {
  margin: 28px 12px 10px;
  color: #a1a49e;
  font-size: 9px;
  font-weight: 600;
  letter-spacing: 0.16em;
}

.current-path {
  display: flex;
  align-items: center;
  gap: 9px;
  margin: 0 5px;
  padding: 10px 10px;
  border: 1px solid var(--soft-line);
  border-radius: 10px;
  color: #5f665f;
  background: rgba(255, 255, 255, 0.45);
  font-size: 11px;
}

.current-path svg {
  flex: 0 0 auto;
  color: var(--accent);
}

.current-path span {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.week-card {
  margin-top: 18px;
  padding: 15px;
  border: 1px solid var(--soft-line);
  border-radius: 14px;
  background: rgba(255, 255, 255, 0.54);
}

.week-heading {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
}

.week-heading div {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.week-heading small {
  color: #969a94;
  font-size: 9px;
  letter-spacing: 0.08em;
}

.week-heading strong {
  font-size: 13px;
}

.week-badge {
  display: inline-flex;
  align-items: center;
  gap: 1px;
  padding: 3px 6px;
  border-radius: 999px;
  color: var(--green);
  background: var(--green-soft);
  font-size: 9px;
  font-weight: 600;
}

.bars {
  display: flex;
  align-items: flex-end;
  gap: 5px;
  height: 50px;
  margin-top: 14px;
}

.bars span {
  flex: 1;
  min-height: 8px;
  border-radius: 3px 3px 1px 1px;
  background: #dedbd3;
}

.bars span.today {
  background: var(--accent);
}

.bar-labels {
  display: flex;
  gap: 5px;
  margin-top: 6px;
}

.bar-labels span {
  flex: 1;
  color: #a8aaa5;
  font-size: 8px;
  text-align: center;
}

.sidebar-spacer {
  flex: 1;
}

.tip-card {
  display: flex;
  gap: 10px;
  padding: 12px;
  border-radius: 12px;
  color: #6d5a36;
  background: #f3ead7;
}

.tip-icon {
  display: grid;
  place-items: center;
  flex: 0 0 auto;
  width: 30px;
  height: 30px;
  border-radius: 9px;
  background: rgba(255, 255, 255, 0.5);
}

.tip-card strong {
  display: block;
  margin-top: 1px;
  font-size: 10px;
}

.tip-card p {
  margin: 4px 0 0;
  color: #88785b;
  font-size: 9px;
  line-height: 1.55;
}

.profile {
  display: flex;
  align-items: center;
  gap: 9px;
  margin-top: 16px;
  padding: 14px 4px 0;
  border-top: 1px solid var(--soft-line);
}

.avatar {
  display: grid;
  place-items: center;
  width: 33px;
  height: 33px;
  border-radius: 50%;
  color: #f8f3e8;
  background: #6f776a;
  font-family: Georgia, serif;
  font-size: 14px;
}

.profile-copy {
  display: flex;
  flex: 1;
  flex-direction: column;
  gap: 2px;
}

.profile-copy strong {
  font-size: 10px;
}

.profile-copy small {
  color: #a0a39d;
  font-size: 8px;
}

.profile-more {
  border: 0;
  color: #969a94;
  background: transparent;
  cursor: pointer;
}

@media (max-width: 960px) {
  .sidebar {
    position: relative;
    display: none;
  }
}
</style>
