<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue';

const props = withDefaults(
  defineProps<{
    checked: boolean;
    indeterminate?: boolean;
    disabled?: boolean;
    ariaLabel: string;
  }>(),
  {
    indeterminate: false,
    disabled: false,
  },
);

const emit = defineEmits<{
  toggle: [];
}>();

const inputRef = ref<HTMLInputElement | null>(null);
const isMixed = computed(() => props.indeterminate && !props.checked);

function syncIndeterminate(): void {
  if (inputRef.value) {
    inputRef.value.indeterminate = isMixed.value;
  }
}

onMounted(syncIndeterminate);
watch(() => [props.checked, props.indeterminate], syncIndeterminate);

function handleChange(): void {
  if (!props.disabled) emit('toggle');
}
</script>

<template>
  <label
    class="tag-checkbox"
    :class="{
      'is-checked': checked,
      'is-mixed': isMixed,
      'is-disabled': disabled,
    }"
  >
    <input
      ref="inputRef"
      class="tag-checkbox__input"
      type="checkbox"
      :checked="checked"
      :disabled="disabled"
      :aria-label="ariaLabel"
      :aria-checked="isMixed ? 'mixed' : checked"
      @change="handleChange"
    />
    <span class="tag-checkbox__box" aria-hidden="true">
      <svg v-if="checked && !isMixed" viewBox="0 0 16 16" width="12" height="12">
        <path
          d="M3.5 8.4 6.7 11.5 12.6 4.8"
          fill="none"
          stroke="currentColor"
          stroke-width="2.2"
          stroke-linecap="round"
          stroke-linejoin="round"
        />
      </svg>
      <span v-else-if="isMixed" class="tag-checkbox__dash"></span>
    </span>
  </label>
</template>
