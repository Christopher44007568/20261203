<script setup lang="ts">
import { ref, watch } from 'vue'
import { useResearchStore } from '../stores/research'
import type { TagChangeMode } from '../types/domain'
import TagInput from './TagInput.vue'

const store = useResearchStore()
const state = store.state

const mode = ref<TagChangeMode>('append')
const draftTags = ref<string[]>([])

const modes: Array<{ value: TagChangeMode; title: string; description: string }> = [
  { value: 'append', title: '追加标签', description: '保留原标签，合并新增标签并去重。' },
  { value: 'remove', title: '移除标签', description: '从所选样本中删除这里填写的标签。' },
  { value: 'replace', title: '替换标签', description: '用当前标签集合覆盖每个样本的全部标签。' }
]

watch(
  () => state.tagDialogOpen,
  (open) => {
    if (open) {
      mode.value = 'append'
      draftTags.value = []
    }
  }
)

function canApply(): boolean {
  return state.tagTargetIds.length > 0 && (mode.value === 'replace' || draftTags.value.length > 0)
}

function apply() {
  if (!canApply()) return
  store.applyBatchTags(draftTags.value, mode.value)
}
</script>

<template>
  <div v-if="state.tagDialogOpen" class="overlay dialog-overlay" @click.self="store.closeTagDialog()">
    <section class="modal" role="dialog" aria-modal="true" aria-labelledby="batch-tag-title">
      <header class="modal-header">
        <div>
          <h2 id="batch-tag-title" class="modal-title">批量修改标签</h2>
          <p class="modal-description">将对 {{ state.tagTargetIds.length }} 个已选样本执行标签变更；选择集合不会因切换视图而清空。</p>
        </div>
        <button class="icon-btn modal-close" type="button" aria-label="关闭" @click="store.closeTagDialog()">×</button>
      </header>

      <div class="modal-body">
        <div class="mode-options" role="radiogroup" aria-label="标签变更模式">
          <button
            v-for="option in modes"
            :key="option.value"
            class="mode-option"
            :class="{ active: mode === option.value }"
            type="button"
            role="radio"
            :aria-checked="mode === option.value"
            @click="mode = option.value"
          >
            <strong>{{ option.title }}</strong>
            <span>{{ option.description }}</span>
          </button>
        </div>

        <div class="form-section">
          <div class="field-label">
            {{ mode === 'remove' ? '要移除的标签' : mode === 'replace' ? '替换后的完整标签集合' : '要追加的标签' }}
          </div>
          <TagInput v-model="draftTags" :suggestions="store.allTags.value" />
          <p v-if="mode === 'replace' && draftTags.length === 0" class="field-help danger-text">
            当前为空：应用后会清空所选样本的全部标签。
          </p>
          <p v-else class="field-help">标签会自动去除首尾空格并去重；也可以直接选择历史标签。</p>
        </div>
      </div>

      <footer class="modal-footer">
        <span class="footer-note">操作后样本更新时间会刷新，校验结果不受标签影响。</span>
        <button class="btn" type="button" @click="store.closeTagDialog()">取消</button>
        <button class="btn btn-primary" type="button" :disabled="!canApply()" @click="apply">
          应用到 {{ state.tagTargetIds.length }} 个样本
        </button>
      </footer>
    </section>
  </div>
</template>
