<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useResearchStore } from '../stores/research'
import { buildTreeRows } from '../domain/tree'

const store = useResearchStore()
const state = store.state
const targetCategoryId = ref<string | null>(null)

const categoryRows = computed(() =>
  buildTreeRows(
    state.categories,
    [],
    new Set(state.categories.map((category) => category.id))
  ).flatMap((row) =>
    row.kind === 'category' ? [{ key: row.key, depth: row.depth, category: row.category }] : []
  )
)

const targetSamples = computed(() =>
  state.samples.filter((sample) => state.moveTargetIds.includes(sample.id))
)

watch(
  () => state.moveDialogOpen,
  (open) => {
    if (open) targetCategoryId.value = null
  }
)

function confirmMove() {
  if (!targetCategoryId.value) return
  store.moveSamples(targetCategoryId.value)
}
</script>

<template>
  <div v-if="state.moveDialogOpen" class="overlay dialog-overlay" @click.self="store.closeMoveDialog()">
    <section class="modal wide" role="dialog" aria-modal="true" aria-labelledby="move-title">
      <header class="modal-header">
        <div>
          <h2 id="move-title" class="modal-title">移动样本到分类层</h2>
          <p class="modal-description">
            已选择 {{ targetSamples.length }} 个样本。移动后将按目标层的字段集合与附件策略立即重新校验。
          </p>
        </div>
        <button class="icon-btn modal-close" type="button" aria-label="关闭" @click="store.closeMoveDialog()">×</button>
      </header>

      <div class="modal-body">
        <div class="policy-hint" style="margin:0 0 14px">
          同名同类型字段会保留；目标层未定义的字段会标记为“未知字段”，缺失的必填字段会报错。附件引用会检查是否存在、重复、格式、大小和数量限制。
        </div>

        <div class="target-tree" role="radiogroup" aria-label="目标分类层">
          <button
            v-for="row in categoryRows"
            :key="row.key"
            class="target-category"
            :class="{ active: targetCategoryId === row.category.id }"
            type="button"
            role="radio"
            :aria-checked="targetCategoryId === row.category.id"
            :style="`--target-depth: ${row.depth}`"
            @click="targetCategoryId = row.category.id"
          >
            <span class="target-radio" aria-hidden="true"></span>
            <span class="tree-icon" :class="row.category.nodeType" style="width:26px;height:26px;font-size:12px">
              {{ row.category.nodeType === 'group' ? '组' : '层' }}
            </span>
            <span class="target-category-main">
              <span class="target-category-name">
                {{ row.category.name }}
                <span class="badge" :class="row.category.nodeType === 'group' ? 'badge-purple' : 'badge-primary'">
                  {{ row.category.nodeType === 'group' ? '分组' : '研究层' }}
                </span>
              </span>
              <span class="target-category-meta">
                <span>{{ row.category.fieldSchema.length }} 个字段</span>
                <span>附件 {{ row.category.attachmentPolicy.minCount ?? 0 }}–{{ row.category.attachmentPolicy.maxCount }} 个</span>
                <span>{{ row.category.attachmentPolicy.allowedExtensions?.slice(0, 5).join(' / ') || '扩展名不限' }}</span>
              </span>
            </span>
          </button>
        </div>
      </div>

      <footer class="modal-footer">
        <span class="footer-note">移动不会清空选择，也不会删除原始字段值。</span>
        <button class="btn" type="button" @click="store.closeMoveDialog()">取消</button>
        <button class="btn btn-primary" type="button" :disabled="!targetCategoryId" @click="confirmMove">
          移动并重新校验
        </button>
      </footer>
    </section>
  </div>
</template>
