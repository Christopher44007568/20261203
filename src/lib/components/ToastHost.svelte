<script lang="ts">
  import { store } from '../transfer/store.svelte';
</script>

<div class="toast-host" aria-live="polite" aria-atomic="false">
  {#each store.toasts as toast (toast.id)}
    <div class={`toast toast-${toast.kind}`} role="status">
      <span class="toast-badge" aria-hidden="true">
        {toast.kind === 'success' ? '✓' : toast.kind === 'error' ? '✕' : 'i'}
      </span>
      <span class="toast-message">{toast.message}</span>
      <button
        type="button"
        class="toast-close"
        aria-label="关闭提示"
        onclick={() => store.dismissToast(toast.id)}
      >
        ×
      </button>
    </div>
  {/each}
</div>

<style>
  .toast-host {
    position: fixed;
    right: 18px;
    bottom: 18px;
    z-index: 60;
    display: flex;
    flex-direction: column;
    gap: 10px;
    width: min(420px, calc(100vw - 36px));
    pointer-events: none;
  }

  .toast {
    pointer-events: auto;
    display: flex;
    align-items: flex-start;
    gap: 10px;
    padding: 12px 12px 12px 14px;
    border-radius: 12px;
    background: var(--surface);
    border: 1px solid var(--border);
    box-shadow: 0 12px 32px rgba(15, 23, 42, 0.18);
    font-size: 13px;
    line-height: 1.5;
    color: var(--text-primary);
    animation: toast-in 0.22s ease;
  }

  @keyframes toast-in {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.98);
    }
    to {
      opacity: 1;
      transform: none;
    }
  }

  .toast-badge {
    flex: none;
    width: 20px;
    height: 20px;
    margin-top: 1px;
    border-radius: 50%;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 12px;
    font-weight: 900;
    color: #fff;
  }

  .toast-success .toast-badge {
    background: #16a34a;
  }

  .toast-error .toast-badge {
    background: #dc2626;
  }

  .toast-info .toast-badge {
    background: var(--brand);
    font-style: italic;
  }

  .toast-message {
    flex: 1;
  }

  .toast-close {
    flex: none;
    border: none;
    background: transparent;
    color: var(--text-muted);
    font-size: 16px;
    line-height: 1;
    cursor: pointer;
    padding: 2px 4px;
    border-radius: 6px;
  }

  .toast-close:hover {
    background: var(--border-soft);
    color: var(--text-primary);
  }
</style>
