<script setup lang="ts">
import { computed } from 'vue';
import { DEMO_ENTRIES, FLAG_CATALOG, APP_NAME } from './data/catalog';
import { store } from './core/store';
import ScopeBar from './components/ScopeBar.vue';
import FlagRow from './components/FlagRow.vue';
import EntryCard from './components/EntryCard.vue';
import ImportDialog from './components/ImportDialog.vue';
import EntryModal from './components/EntryModal.vue';
import ToastStack from './components/ToastStack.vue';
import Icon from './components/Icon.vue';

const evaluations = store.evaluations;

const stats = computed(() => {
  const all = Array.from(evaluations.value.values());
  return {
    total: all.length,
    rawOn: all.filter((item) => item.rawValue).length,
    locked: all.filter((item) => !item.available).length,
    fallbackActive: all.filter((item) => item.usedFallback && item.effectiveValue).length,
    effectiveOn: all.filter((item) => item.effectiveValue).length,
  };
});

function evaluationFor(key: string) {
  return evaluations.value.get(key);
}

function onEntryOpen(entryId: string): void {
  store.openEntry(entryId);
}
</script>

<template>
  <div class="app-shell">
    <header class="topbar">
      <div class="brand">
        <span class="brand-mark" aria-hidden="true">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round">
            <path d="M4 7h10" />
            <path d="M18 7h2" />
            <circle cx="16" cy="7" r="2.2" fill="currentColor" stroke="none" />
            <path d="M4 17h4" />
            <path d="M12 17h8" />
            <circle cx="10" cy="17" r="2.2" fill="currentColor" stroke="none" />
          </svg>
        </span>
        <div class="brand-text">
          <h1>
            {{ APP_NAME }}
            <span class="local-pill">纯本地 · 无网络请求</span>
          </h1>
          <p>Vue 3 + TypeScript 功能开关配置面板 · 作用域 / 默认值 / 依赖关系 / 回退开关</p>
        </div>
      </div>

      <div class="topbar-actions">
        <button
          type="button"
          class="btn"
          data-testid="open-import"
          @click="store.openImportDialog()"
        >
          <Icon name="import" :size="16" /> 导入配置
        </button>
        <button
          type="button"
          class="btn"
          data-testid="export-config"
          @click="store.exportConfig()"
        >
          <Icon name="export" :size="16" /> 导出配置
        </button>
        <button
          type="button"
          class="btn btn--danger-ghost"
          :class="{ 'btn--armed': store.state.resetArmed }"
          data-testid="reset-all"
          :aria-label="store.state.resetArmed ? '再次点击确认全部恢复默认' : '全部恢复默认'"
          @click="store.armResetAll()"
        >
          <Icon name="reset" :size="16" />
          {{ store.state.resetArmed ? '再点一次确认重置' : '全部恢复默认' }}
        </button>
      </div>
    </header>

    <section class="section" aria-labelledby="entries-heading">
      <div class="section-head">
        <h2 class="section-title" id="entries-heading">
          <span class="eyebrow">界面入口</span>
          功能入口实时受开关控制
        </h2>
        <p class="section-hint">入口角标会标出不可用 / 回退原因，点击可用入口可查看完整求值链路。</p>
      </div>
      <div class="entries-grid" data-testid="entries-grid">
        <EntryCard
          v-for="entry in DEMO_ENTRIES"
          :key="entry.id"
          :entry="entry"
          :evaluation="evaluationFor(entry.flagKey)!"
          @open="onEntryOpen"
        />
      </div>
    </section>

    <section class="section" id="flag-panel" aria-labelledby="panel-heading">
      <div class="panel-card">
        <div class="panel-head">
          <div>
            <h2 id="panel-heading">功能开关配置</h2>
            <p>
              选择作用域后调整开关，覆盖值写入浏览器 localStorage；关闭父开关会自动锁定依赖项且不覆盖其原选择，
              恢复父开关后自动沿用。导入配置的冲突将逐项决策。
            </p>
          </div>
          <div class="stat-chips" data-testid="stat-chips">
            <span class="stat-chip">开关总数<b>{{ stats.total }}</b></span>
            <span class="stat-chip stat-chip--on">选择开启<b>{{ stats.rawOn }}</b></span>
            <span class="stat-chip">入口生效<b>{{ stats.effectiveOn }}</b></span>
            <span class="stat-chip stat-chip--locked">依赖锁定<b>{{ stats.locked }}</b></span>
            <span v-if="stats.fallbackActive > 0" class="stat-chip">回退生效<b>{{ stats.fallbackActive }}</b></span>
          </div>
        </div>

        <ScopeBar />

        <div class="scope-bar" style="padding-top: 0; padding-bottom: 0">
          <div class="flag-relations" style="margin-top: 0" data-testid="legend">
            <span class="rel"><span class="rel-dot"></span>依赖正常开启</span>
            <span class="rel rel--off"><span class="rel-dot"></span>依赖被关闭</span>
            <span class="rel rel--blocked"><span class="rel-dot"></span>依赖被上游锁定</span>
            <span class="rel rel--fallback"><span class="rel-dot"></span>回退开关</span>
          </div>
        </div>

        <div class="flag-list" data-testid="flag-list">
          <FlagRow
            v-for="flag in FLAG_CATALOG"
            :key="flag.key"
            :evaluation="evaluationFor(flag.key)!"
          />
        </div>
      </div>
    </section>

    <footer style="text-align: center; margin-top: 8px; color: var(--text-3); font-size: 12px; line-height: 1.8">
      <p style="margin: 0">
        本面板为纯本地工具：配置仅保存在当前浏览器 localStorage（键
        <code style="font-family: var(--mono)">nebula-local-flag-panel:v1</code>），不依赖任何后端或网络服务。
      </p>
      <p style="margin: 2px 0 0">Vue 3 · TypeScript · Vite · 依赖图求值 + 作用域优先级 + 冲突逐项导入</p>
    </footer>

    <ImportDialog />
    <EntryModal />
    <ToastStack />
  </div>
</template>
