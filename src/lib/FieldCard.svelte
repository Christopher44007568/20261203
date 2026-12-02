<script lang="ts">
  import type { SyncedField } from '../state/synced-state.svelte';
  import type { FieldConfig } from '../state/config';

  let { config, field }: { config: FieldConfig; field: SyncedField<string> } = $props();

</script>

<section class="card {config.kind === 'draft' ? 'full' : ''}">
  <div class="row" style="justify-content: space-between;">
    <h2>{config.label}</h2>
    <div class="strategy" role="group" aria-label="{config.label} 同步策略">
      <button
        class={field.strategy === 'sync' ? 'active' : ''}
        onclick={() => field.setStrategy('sync')}
      >同步</button>
      <button
        class={field.strategy === 'isolated' ? 'active' : ''}
        onclick={() => field.setStrategy('isolated')}
      >隔离</button>
    </div>
  </div>
  <p class="hint">{config.description}</p>

  {#if config.kind === 'draft'}
    <textarea
      value={field.value}
      oninput={(event) => field.set((event.currentTarget as HTMLTextAreaElement).value)}
      placeholder="在此输入草稿…"
    ></textarea>
  {:else if config.options}
    <div class="seg">
      {#each config.options as option}
        <button
          class={field.value === option ? 'active' : ''}
          onclick={() => field.set(option)}
        >{option}</button>
      {/each}
    </div>
  {/if}

  <div class="meta">
    策略：{field.strategy === 'sync' ? '跨标签页同步（LWW 收敛）' : '当前标签页隔离'}
    · {field.strategy === 'sync' ? field.stampText : '隔离值不参与合并'}
  </div>
</section>
