<script lang="ts">
  import type { Notification } from '../network/types';

  interface Props {
    notifications: Notification[];
    onDismiss: (id: string) => void;
  }

  let { notifications, onDismiss }: Props = $props();
</script>

<!-- 同主题通知在 store 层已被替换，这里不会出现重复项 -->
<div class="toast-host" aria-live="polite">
  {#each notifications as item (item.id)}
    <article class="toast" data-level={item.level}>
      <div class="body">
        <strong>{item.title}</strong>
        {#if item.message}
          <p>{item.message}</p>
        {/if}
      </div>
      <button
        type="button"
        class="close"
        aria-label="关闭通知"
        onclick={() => onDismiss(item.id)}
      >
        ×
      </button>
    </article>
  {/each}
</div>

<style>
  .toast-host {
    position: fixed;
    right: 18px;
    bottom: 18px;
    display: flex;
    flex-direction: column;
    gap: 10px;
    z-index: 50;
    max-width: min(380px, calc(100vw - 36px));
  }

  .toast {
    display: flex;
    align-items: flex-start;
    gap: 10px;
    background: var(--panel);
    border: 1px solid var(--border);
    border-left-width: 4px;
    border-radius: 12px;
    padding: 12px 14px;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    animation: slide-in 0.18s ease-out;
  }

  .toast[data-level='success'] {
    border-left-color: var(--online);
  }
  .toast[data-level='warning'] {
    border-left-color: var(--slow);
  }
  .toast[data-level='error'] {
    border-left-color: var(--offline);
  }
  .toast[data-level='info'] {
    border-left-color: var(--info);
  }

  .body {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .body p {
    margin: 0;
    font-size: 13px;
    color: var(--muted);
    line-height: 1.5;
  }

  .close {
    border: none;
    background: transparent;
    font-size: 18px;
    line-height: 1;
    padding: 2px 6px;
    margin-left: auto;
  }

  @keyframes slide-in {
    from {
      transform: translateY(8px);
      opacity: 0;
    }
    to {
      transform: translateY(0);
      opacity: 1;
    }
  }
</style>
