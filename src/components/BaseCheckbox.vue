<script setup lang="ts">
import { ref, watch } from 'vue'

const props = withDefaults(defineProps<{
  modelValue: boolean
  indeterminate?: boolean
  ariaLabel?: string
}>(), {
  indeterminate: false,
  ariaLabel: '选择'
})

const emit = defineEmits<{
  'update:modelValue': [value: boolean]
}>()

const inputRef = ref<HTMLInputElement | null>(null)

watch(
  () => [props.modelValue, props.indeterminate] as const,
  () => {
    if (inputRef.value) inputRef.value.indeterminate = props.indeterminate
  },
  { immediate: true }
)

function onChange(event: Event) {
  const target = event.target as HTMLInputElement
  emit('update:modelValue', target.checked)
}
</script>

<template>
  <input
    ref="inputRef"
    class="checkbox"
    :class="{ indeterminate }"
    type="checkbox"
    :checked="modelValue"
    :aria-label="ariaLabel"
    :aria-checked="indeterminate ? 'mixed' : modelValue"
    @change="onChange"
  />
</template>
