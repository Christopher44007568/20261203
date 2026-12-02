<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { store } from '../core/store';
import Icon from './Icon.vue';
import type { DecisionChoice, ImportPlanItem } from '../types';

const fileInput = ref<HTMLInputElement | null>(null);

const plan = computed(() => store.state.importPlan);

const conflictItems = computed<ImportPlanItem[]>(
  () => plan.value?.items.filter((item) => item.kind === 'conflict') ?? [],
);
const newItems = computed<ImportPlanItem[]>(
  () => plan.value?.items.filter((item) => item.kind === 'new') ?? [],
);
const unknownItems = computed<ImportPlanItem[]>(
  () => plan.value?.items.filter((item) => item.kind === 'unknown') ?? [],
);

const decidedCount = computed(() => {
  if (!plan.value) return 0;
  return plan.value.items.filter((item) => {
    const choice = store.state.importChoices[item.id];
    return choice === 'use-import' || choice === 'keep-local' || choice === 'skip';
  }).length;
});

function choiceOf(item: ImportPlanItem): DecisionChoice {
  return store.state.importChoices[item.id] ?? (item.kind === 'conflict' ? 'keep-local' : 'use-import');
}

function choose(item: ImportPlanItem, choice: DecisionChoice): void {
  store.setImportChoice(item.id, choice);
}

function chooseAllConflicts(choice: DecisionChoice): void {
  for (const item of conflictItems.value) store.setImportChoice(item.id, choice);
}

function pickFile(): void {
  fileInput.value?.click();
}

async function onFileChange(event: Event): Promise<void> {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (file) await store.handleImportFile(file);
  input.value = '';
}

function apply(): void {
  store.applyImport();
}

function onKeydown(event: KeyboardEvent): void {
  if (event.key === 'Escape') store.closeImportDialog();
}

onMounted(() => window.addEventListener('keydown', onKeydown));
onBeforeUnmount(() => window.removeEventListener('keydown', onKeydown));
</script>

<template>
  <div
    v-if="store.state.importOpen"
    class="modal-overlay"
    data-testid="import-dialog"
    @click.self="store.closeImportDialog()"
  >
    <div class="modal" role="dialog" aria-modal="true" aria-labelledby="import-dialog-title">
      <div class="modal-head">
        <div>
          <h3 id="import-dialog-title">导入本地配置</h3>
          <p v-if="plan">
            文件：{{ plan.fileName }}
            <span v-if="plan.importedAt"> · 导出时间 {{ new Date(plan.importedAt).toLocaleString('zh-CN') }}</span>
          </p>
          <p v-else>选择本面板导出的 JSON 配置文件；所有冲突项都需要你逐项决定保留哪一边。</p>
        </div>
        <button
          type="button"
          class="icon-close"
          aria-label="关闭导入弹窗"
          data-testid="import-close-x"
          @click="store.closeImportDialog()"
        >
          <Icon name="close" :size="15" />
        </button>
      </div>

      <div class="modal-body">
        <p v-if="store.state.importError" class="import-error" data-testid="import-error">
          {{ store.state.importError }}
        </p>

        <div v-if="!plan" class="import-dropzone" data-testid="import-dropzone">
          <input
            ref="fileInput"
            type="file"
            accept="application/json,.json"
            class="import-file-input"
            data-testid="import-file-input"
            @change="onFileChange"
          />
          <button type="button" class="btn btn--primary" data-testid="import-pick-file" @click="pickFile">
            <Icon name="import" :size="16" /> 选择配置文件（.json）
          </button>
          <p class="scope-desc" style="margin-bottom: 0">
            导入仅合并开关覆盖值，不会上传任何数据；未知开关 key 会被识别并忽略。
          </p>
        </div>

        <template v-else>
          <div v-if="conflictItems.length > 0" class="decision-toolbar">
            <span class="decision-group-title" style="margin: 0">
              冲突项 <span class="count-pill">{{ conflictItems.length }}</span>
              （同一作用域下两边取值不同，请逐项决定）
            </span>
            <div class="bulk-actions">
              <button type="button" class="mini-btn" data-testid="bulk-conflicts-keep" @click="chooseAllConflicts('keep-local')">
                冲突全部保留本地
              </button>
              <button type="button" class="mini-btn" data-testid="bulk-conflicts-use" @click="chooseAllConflicts('use-import')">
                冲突全部采用导入
              </button>
            </div>
          </div>

          <div
            v-for="item in conflictItems"
            :key="item.id"
            class="decision-row decision-row--conflict"
            :data-testid="`conflict-row-${item.id}`"
          >
            <div class="decision-info">
              <div class="decision-name">
                {{ item.label }}
                <span class="chip chip--category">{{ item.scopeLabel }}</span>
                <span class="chip chip--key">{{ item.key }}</span>
              </div>
              <div class="decision-meta">
                本地值
                <span class="value-pill" :class="item.localValue ? 'value-pill--on' : 'value-pill--off'">
                  {{ item.localValue ? '开' : '关' }}
                </span>
                <Icon name="swap" :size="13" />
                导入值
                <span class="value-pill" :class="item.incomingValue ? 'value-pill--on' : 'value-pill--off'">
                  {{ item.incomingValue ? '开' : '关' }}
                </span>
              </div>
            </div>
            <div class="decision-options" role="group" :aria-label="`${item.label}冲突决策`">
              <button
                type="button"
                class="choice-btn choice-btn--keep"
                :aria-pressed="choiceOf(item) === 'keep-local'"
                :data-testid="`conflict-keep-${item.id}`"
                @click="choose(item, 'keep-local')"
              >
                保留本地
              </button>
              <button
                type="button"
                class="choice-btn"
                :aria-pressed="choiceOf(item) === 'use-import'"
                :data-testid="`conflict-use-${item.id}`"
                @click="choose(item, 'use-import')"
              >
                采用导入
              </button>
            </div>
          </div>

          <div v-if="newItems.length > 0">
            <div class="decision-group-title">
              新增覆盖项 <span class="count-pill">{{ newItems.length }}</span>
            </div>
            <div
              v-for="item in newItems"
              :key="item.id"
              class="decision-row"
              :data-testid="`new-row-${item.id}`"
            >
              <div class="decision-info">
                <div class="decision-name">
                  {{ item.label }}
                  <span class="chip chip--category">{{ item.scopeLabel }}</span>
                  <span class="chip chip--key">{{ item.key }}</span>
                </div>
                <div class="decision-meta">
                  导入值
                  <span class="value-pill" :class="item.incomingValue ? 'value-pill--on' : 'value-pill--off'">
                    {{ item.incomingValue ? '开' : '关' }}
                  </span>
                  <span>（本地该作用域未设置）</span>
                </div>
              </div>
              <div class="decision-options">
                <button
                  type="button"
                  class="choice-btn"
                  :aria-pressed="choiceOf(item) === 'use-import'"
                  :data-testid="`new-use-${item.id}`"
                  @click="choose(item, 'use-import')"
                >
                  导入
                </button>
                <button
                  type="button"
                  class="choice-btn choice-btn--skip"
                  :aria-pressed="choiceOf(item) === 'skip'"
                  :data-testid="`new-skip-${item.id}`"
                  @click="choose(item, 'skip')"
                >
                  跳过
                </button>
              </div>
            </div>
          </div>

          <div v-if="unknownItems.length > 0">
            <div class="decision-group-title">
              未知开关（将忽略） <span class="count-pill">{{ unknownItems.length }}</span>
            </div>
            <div
              v-for="item in unknownItems"
              :key="item.id"
              class="decision-row"
              :data-testid="`unknown-row-${item.id}`"
            >
              <div class="decision-info">
                <div class="decision-name">
                  <span class="chip chip--key">{{ item.key }}</span>
                  <span class="chip chip--category">{{ item.scopeLabel }}</span>
                </div>
                <div class="decision-meta">目录中不存在该开关定义，应用导入时会自动跳过。</div>
              </div>
              <span class="chip">忽略</span>
            </div>
          </div>
        </template>
      </div>

      <div v-if="plan" class="modal-foot">
        <span class="foot-summary" data-testid="import-summary">
          已逐项决策 {{ decidedCount }} / {{ plan.items.length }} 项 ·
          冲突 {{ plan.conflictCount }} · 新增 {{ plan.newCount }} · 未知 {{ plan.unknownCount }}
        </span>
        <div class="modal-foot-actions">
          <button type="button" class="btn" data-testid="import-cancel" @click="store.closeImportDialog()">
            取消
          </button>
          <button
            type="button"
            class="btn btn--primary"
            data-testid="import-apply"
            :disabled="plan.items.length === 0"
            @click="apply"
          >
            应用逐项决策
          </button>
        </div>
      </div>
    </div>
  </div>
</template>
