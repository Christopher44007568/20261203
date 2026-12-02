<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted } from 'vue';
import { DEMO_ENTRIES, FLAG_MAP } from '../data/catalog';
import { SCOPE_MAP } from '../data/scopes';
import { describeUnavailable } from '../core/engine';
import { store } from '../core/store';
import Icon from './Icon.vue';

const entry = computed(() =>
  DEMO_ENTRIES.find((item) => item.id === store.state.entryModalId) ?? null,
);

const evaluation = computed(() =>
  entry.value ? store.evaluations.value.get(entry.value.flagKey) ?? null : null,
);

const reasons = computed(() => (evaluation.value ? describeUnavailable(evaluation.value) : []));

const scopeName = computed(() => SCOPE_MAP[store.state.activeScope].label);

function close(): void {
  store.closeEntry();
}

function goToPanel(): void {
  store.closeEntry();
  requestAnimationFrame(() => {
    document.getElementById('flag-panel')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') close();
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));

function depName(key: string): string {
  return FLAG_MAP.get(key)?.name ?? key;
}
</script>

<template>
  <div
    v-if="entry && evaluation"
    class="modal-overlay"
    data-testid="entry-modal"
    @click.self="close"
  >
    <div class="modal modal--narrow" role="dialog" aria-modal="true" aria-labelledby="entry-modal-title">
      <div class="modal-head">
        <div class="detail-feature-head" style="margin-bottom: 0">
          <span class="entry-icon"><Icon :name="entry.icon" :size="27" /></span>
          <div>
            <h4 id="entry-modal-title">{{ entry.title }}</h4>
            <p>{{ entry.description }}</p>
          </div>
        </div>
        <button type="button" class="icon-close" aria-label="关闭详情" data-testid="entry-modal-close" @click="close">
          <Icon name="close" :size="15" />
        </button>
      </div>

      <div class="modal-body">
        <div
          v-if="reasons.length > 0"
          class="reason-box"
          :class="{ 'reason-box--fallback': evaluation.usedFallback && evaluation.effectiveValue }"
          style="margin-top: 0; margin-bottom: 14px"
          data-testid="entry-modal-reasons"
        >
          <span class="reason-icon-inline"><Icon name="info" :size="15" /></span>
          <div>
            <ul>
              <li v-for="(line, index) in reasons" :key="index">{{ line }}</li>
            </ul>
          </div>
        </div>

        <div class="trace-list" data-testid="entry-trace">
          <div class="trace-item">
            <span class="trace-key">关联开关</span>
            <span class="trace-val">
              {{ evaluation.def.name }} <code>{{ evaluation.def.key }}</code>
            </span>
          </div>
          <div class="trace-item">
            <span class="trace-key">目录默认值</span>
            <span class="trace-val">{{ evaluation.def.defaultValue ? '开启' : '关闭' }}</span>
          </div>
          <div class="trace-item">
            <span class="trace-key">作用域解析</span>
            <span class="trace-val">
              当前编辑层「{{ scopeName }}」显示{{ evaluation.scopeLayerValue ? '开启' : '关闭' }}
              （{{ evaluation.scopeHasOverride ? '本层显式覆盖' : `继承自 ${evaluation.inheritedFrom === 'default' ? '目录默认值' : SCOPE_MAP[evaluation.inheritedFrom].label}` }}）；
              跨层合并后的选择为 <b>{{ evaluation.rawValue ? '开启' : '关闭' }}</b>
            </span>
          </div>
          <div class="trace-item">
            <span class="trace-key">依赖关系</span>
            <span class="trace-val">
              <template v-if="evaluation.def.dependsOn.length === 0">无上游依赖</template>
              <template v-else>
                <span
                  v-for="depKey in evaluation.def.dependsOn"
                  :key="depKey"
                  class="rel"
                  :class="store.evaluations.value.get(depKey)?.available && store.evaluations.value.get(depKey)?.rawValue ? 'rel' : (store.evaluations.value.get(depKey)?.available ? 'rel rel--off' : 'rel rel--blocked')"
                  style="margin-right: 6px"
                >
                  <span class="rel-dot"></span>{{ depName(depKey) }}
                  （{{ store.evaluations.value.get(depKey)?.available
                    ? (store.evaluations.value.get(depKey)?.rawValue ? '正常开启' : '已关闭')
                    : '被锁定' }}）
                </span>
              </template>
            </span>
          </div>
          <div class="trace-item">
            <span class="trace-key">回退开关</span>
            <span class="trace-val">
              <template v-if="evaluation.def.fallbackKey">
                {{ evaluation.fallbackEvaluation?.def.name ?? depName(evaluation.def.fallbackKey) }}
                （当前有效值：{{ evaluation.fallbackEvaluation?.effectiveValue ? '开启' : '关闭' }}）
              </template>
              <template v-else>未配置</template>
            </span>
          </div>
          <div class="trace-item">
            <span class="trace-key">入口最终状态</span>
            <span class="trace-val">
              <b :style="{ color: evaluation.effectiveValue ? 'var(--on)' : 'var(--red)' }">
                {{ evaluation.effectiveValue ? '可用' : '不可用' }}
              </b>
              <span v-if="evaluation.usedFallback">（经回退开关求值）</span>
            </span>
          </div>
        </div>
      </div>

      <div class="modal-foot">
        <span class="foot-summary">所有状态均来自本地配置，刷新后保持。</span>
        <div class="modal-foot-actions">
          <button type="button" class="btn" data-testid="entry-modal-goto-panel" @click="goToPanel">
            前往开关面板
          </button>
          <button type="button" class="btn btn--primary" data-testid="entry-modal-ok" @click="close">
            知道了
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
