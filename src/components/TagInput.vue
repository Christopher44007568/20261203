<script setup lang="ts">
import { computed, ref } from 'vue'
import { normalizeTags, splitTagText } from '../domain/tags'

const props = withDefaults(defineProps<{
  modelValue: string[]
  suggestions?: string[]
  placeholder?: string
}>(), {
  suggestions: () => [],
  placeholder: '输入标签后按回车，支持逗号分隔'
})

const emit = defineEmits<{
  'update:modelValue': [tags: string[]]
}>()

const input = ref('')
const tags = computed({
  get: () => props.modelValue,
  set: (value: string[]) => emit('update:modelValue', normalizeTags(value))
})

function commitInput() {
  const parts = splitTagText(input.value)
  if (parts.length > 0) tags.value = [...new Set([...tags.value, ...parts])]
  input.value = ''
}

function onKeydown(event: KeyboardEvent) {
  if (event.key === 'Enter' || event.key === ',' || event.key === '，' || event.key === ';' || event.key === '；') {
    event.preventDefault()
    commitInput()
  }
}

function removeTag(tag: string) {
  tags.value = tags.value.filter((item) => item !== tag)
}

function addSuggestion(tag: string) {
  if (!tags.value.includes(tag)) tags.value = [...tags.value, tag]
}
</script>

<template>
  <div>
    <div class="tag-editor">
      <span v-for="tag in tags" :key="tag" class="tag-chip removable">
        {{ tag }}
        <button type="button" :aria-label="`移除标签 ${tag}`" @click="removeTag(tag)">×</button>
      </span>
      <input
        v-model="input"
        type="text"
        :placeholder="tags.length === 0 ? placeholder : '继续添加标签…'"
        aria-label="标签输入"
        @keydown="onKeydown"
        @blur="commitInput"
      />
    </div>
    <div v-if="suggestions.length" class="tag-suggestions">
      <button
        v-for="suggestion in suggestions.filter((tag) => !tags.includes(tag)).slice(0, 12)"
        :key="suggestion"
        class="tag-suggestion"
        type="button"
        @click="addSuggestion(suggestion)"
      >
        + {{ suggestion }}
      </button>
    </div>
  </div>
</template>
