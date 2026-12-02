<script lang="ts">
  import type { CheckState } from '../selection/SelectionEngine';

  export let state: CheckState = 'unchecked';
  export let label = '选择';
  export let onToggle: () => void = () => {};
</script>

<button
  type="button"
  class="tri-check"
  class:checked={state === 'checked'}
  class:mixed={state === 'indeterminate'}
  role="checkbox"
  aria-checked={state === 'checked' ? 'true' : state === 'indeterminate' ? 'mixed' : 'false'}
  aria-label={label}
  title={state === 'checked' ? '已全选，点击取消整棵子树' : state === 'indeterminate' ? '部分选中，点击全选整棵子树' : '点击全选整棵子树'}
  on:click={(event) => {
    event.stopPropagation();
    onToggle();
  }}
>
  {#if state === 'checked'}
    <svg viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <path d="M3.5 8.4l3 3 6-6.6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" />
    </svg>
  {:else if state === 'indeterminate'}
    <span class="dash" aria-hidden="true"></span>
  {/if}
</button>
