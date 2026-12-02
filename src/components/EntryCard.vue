<script setup lang="ts">
import { computed } from 'vue';
import { describeUnavailable } from '../core/engine';
import Icon from './Icon.vue';
import type { DemoEntry, FlagEvaluation, IconName } from '../types';

const props = defineProps<{
  entry: DemoEntry;
  evaluation: FlagEvaluation;
}>();

const emit = defineEmits<{ (event: 'open', entryId: string): void }>();

const reasonLines = computed(() => describeUnavailable(props.evaluation));

const available = computed(() => props.evaluation.effectiveValue);

const stateClass = computed(() => {
  if (available.value) return props.evaluation.usedFallback ? 'entry-state--fallback' : '';
  return props.evaluation.available ? 'entry-state--off' : 'entry-state--blocked';
});

const stateText = computed(() => {
  const eval_ = props.evaluation;
  if (available.value) {
    return eval_.usedFallback ? '回退通道可用' : '已开启 · 可进入';
  }
  if (!eval_.available) return '不可用 · 依赖未满足';
  return '已关闭';
});

const badgeVariant = computed(() => {
  if (props.evaluation.usedFallback && available.value) return 'reason-badge--fallback';
  if (!props.evaluation.available) return 'reason-badge--red';
  return '';
});

const badgeIcon = computed<IconName>(() => {
  if (props.evaluation.usedFallback && available.value) return 'undo';
  if (!props.evaluation.available) return 'lock';
  return 'pause';
});

const badgeShort = computed(() => reasonLines.value[0] ?? '当前不可用');
const badgeTitle = computed(() => reasonLines.value.join('\n'));

function activate(): void {
  if (available.value) emit('open', props.entry.id);
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    activate();
  }
}
</script>

<template>
  <article
    class="entry-card"
    :class="{ 'entry-card--disabled': !available }"
    role="button"
    :tabindex="available ? 0 : -1"
    :aria-disabled="!available"
    :aria-label="`${entry.title}入口，${stateText}`"
    :data-testid="`entry-${entry.id}`"
    :data-entry-id="entry.id"
    :data-available="String(available)"
    @click="activate"
    @keydown="onKeydown"
  >
    <div class="entry-top">
      <span class="entry-icon">
        <Icon :name="entry.icon" :size="24" />
      </span>
      <span v-if="entry.badge" class="entry-tag">{{ entry.badge }}</span>
    </div>

    <h3 class="entry-name">{{ entry.title }}</h3>
    <p class="entry-desc">{{ entry.description }}</p>

    <button
      v-if="reasonLines.length > 0"
      type="button"
      class="reason-badge"
      :class="badgeVariant"
      :title="badgeTitle"
      :aria-label="`${entry.title}不可用原因：${badgeTitle}`"
      :data-testid="`entry-reason-${entry.id}`"
      tabindex="-1"
      @click.stop
    >
      <span class="reason-icon"><Icon :name="badgeIcon" :size="14" /></span>
      <span class="reason-badge-text">{{ badgeShort }}</span>
    </button>

    <div class="entry-footer">
      <span class="entry-state" :class="stateClass" :data-testid="`entry-state-${entry.id}`">
        {{ stateText }}
      </span>
      <span v-if="available" class="entry-go" aria-hidden="true">进入 →</span>
    </div>
  </article>
</template>
