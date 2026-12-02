<script lang="ts">
  import { X } from '@lucide/svelte';

  export let open = false;
  export let title = '';
  export let subtitle = '';
  export let tone: 'default' | 'warning' = 'default';
  export let onClose: () => void;
</script>

{#if open}
  <div class="modal-layer" role="presentation" on:click={onClose} on:keydown={(event) => event.key === 'Escape' && onClose()}>
    <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
    <section
      class="modal tone-{tone}"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabindex="-1"
      on:click|stopPropagation
      on:keydown|stopPropagation
    >
      <button class="modal-close" type="button" aria-label="关闭" on:click={onClose}>
        <X size={16} />
      </button>
      <div class="modal-icon">
        <slot name="icon"></slot>
      </div>
      <h2>{title}</h2>
      {#if subtitle}<p>{subtitle}</p>{/if}
      <div class="modal-content">
        <slot></slot>
      </div>
      <div class="modal-actions">
        <slot name="actions"></slot>
      </div>
    </section>
  </div>
{/if}

<style>
  .modal-layer {
    position: fixed;
    inset: 0;
    z-index: 80;
    display: grid;
    place-items: center;
    padding: 24px;
    background: rgba(17, 26, 23, 0.34);
    backdrop-filter: blur(4px);
    animation: veil-in 160ms ease both;
  }

  .modal {
    position: relative;
    width: min(420px, 100%);
    padding: 27px;
    border: 1px solid rgba(255, 255, 255, 0.65);
    border-radius: 17px;
    background: #fffefb;
    box-shadow: var(--shadow-lg);
    animation: modal-in 180ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .modal::before {
    position: absolute;
    inset: 0 0 auto;
    height: 3px;
    content: "";
    border-radius: 17px 17px 0 0;
    background: linear-gradient(90deg, #89e6b1, #c5f3d7);
  }

  .tone-warning::before {
    background: linear-gradient(90deg, #efad70, #f5cf9f);
  }

  .modal-close {
    position: absolute;
    top: 15px;
    right: 15px;
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    padding: 0;
    color: #8d9691;
    border: 0;
    border-radius: 7px;
    background: transparent;
    cursor: pointer;
  }

  .modal-close:hover {
    color: #333e39;
    background: #f1f1ec;
  }

  .modal-icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    margin-bottom: 15px;
    color: #27694b;
    border: 1px solid #cfead9;
    border-radius: 11px;
    background: #eefaf3;
  }

  .tone-warning .modal-icon {
    color: #8c5728;
    border-color: #f0dac2;
    background: #fcf4e9;
  }

  h2 {
    margin: 0;
    color: #1c2723;
    font-size: 18px;
    font-weight: 650;
    letter-spacing: -0.025em;
  }

  .modal > p {
    margin: 7px 0 0;
    color: #6d7772;
    font-size: 11.5px;
    line-height: 1.55;
  }

  .modal-content {
    margin-top: 18px;
  }

  .modal-actions {
    display: flex;
    justify-content: flex-end;
    gap: 8px;
    margin-top: 22px;
  }

  @keyframes modal-in {
    from {
      opacity: 0;
      transform: translateY(8px) scale(0.985);
    }
  }

  @keyframes veil-in {
    from {
      background: rgba(17, 26, 23, 0);
      backdrop-filter: blur(0);
    }
  }
</style>
