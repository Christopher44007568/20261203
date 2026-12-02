<script lang="ts">
  import { X } from '@lucide/svelte';

  export let open = false;
  export let title = '';
  export let subtitle = '';
  export let width = '390px';
  export let onClose: () => void;
</script>

{#if open}
  <div class="drawer-layer" role="presentation" on:click={onClose} on:keydown={(event) => event.key === 'Escape' && onClose()}>
    <!-- svelte-ignore a11y_no_noninteractive_element_to_interactive_role -->
    <section
      class="drawer"
      style:width
      role="dialog"
      aria-modal="true"
      aria-label={title}
      tabindex="-1"
      on:click|stopPropagation
      on:keydown|stopPropagation
    >
      <header class="drawer-header">
        <div>
          <p class="overline">VIEW SETTINGS</p>
          <h2>{title}</h2>
          {#if subtitle}<p class="subtitle">{subtitle}</p>{/if}
        </div>
        <button class="close-button" type="button" aria-label="关闭" on:click={onClose}>
          <X size={17} />
        </button>
      </header>
      <div class="drawer-body">
        <slot></slot>
      </div>
      {#if $$slots.footer}
        <footer class="drawer-footer">
          <slot name="footer"></slot>
        </footer>
      {/if}
    </section>
  </div>
{/if}

<style>
  .drawer-layer {
    position: fixed;
    inset: 0;
    z-index: 60;
    display: flex;
    justify-content: flex-end;
    background: rgba(18, 28, 24, 0.18);
    backdrop-filter: blur(2px);
    animation: veil-in 180ms ease both;
  }

  .drawer {
    position: relative;
    display: flex;
    flex-direction: column;
    height: 100%;
    max-width: calc(100vw - 320px);
    padding: 0;
    overflow: hidden;
    background: #fffefb;
    border-left: 1px solid #e5e5df;
    box-shadow: -22px 0 50px rgba(23, 33, 31, 0.09);
    animation: drawer-in 220ms cubic-bezier(0.2, 0.8, 0.2, 1) both;
  }

  .drawer-header {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    padding: 26px 25px 21px;
    border-bottom: 1px solid #ecece6;
  }

  .overline {
    margin: 0 0 7px;
    color: #849089;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.14em;
  }

  h2 {
    margin: 0;
    color: #1e2925;
    font-size: 20px;
    font-weight: 650;
    letter-spacing: -0.025em;
  }

  .subtitle {
    margin: 5px 0 0;
    color: #7d8782;
    font-size: 10.5px;
    line-height: 1.45;
  }

  .close-button {
    display: grid;
    place-items: center;
    width: 31px;
    height: 31px;
    padding: 0;
    margin-left: 16px;
    color: #737e78;
    border: 1px solid #e4e5df;
    border-radius: 8px;
    background: #fbfbf7;
    cursor: pointer;
  }

  .close-button:hover {
    color: #29342f;
    background: #f0f1ec;
  }

  .drawer-body {
    flex: 1;
    padding: 21px 25px 30px;
    overflow-y: auto;
  }

  .drawer-footer {
    display: flex;
    align-items: center;
    justify-content: flex-end;
    gap: 8px;
    padding: 14px 25px;
    border-top: 1px solid #ecece6;
    background: #fbfbf7;
  }

  @keyframes drawer-in {
    from {
      opacity: 0;
      transform: translateX(28px);
    }
    to {
      opacity: 1;
      transform: translateX(0);
    }
  }

  @keyframes veil-in {
    from {
      background: rgba(18, 28, 24, 0);
      backdrop-filter: blur(0);
    }
  }
</style>
