<script lang="ts">
  import { router } from '../lib/router/router.svelte';
  import { focusMainContent } from '../lib/a11y/focus';

  /** 页内路由链接：拦截修饰键 / 新标签行为，走 History API 并立即迁移焦点。 */
  let {
    href,
    class: className = '',
    ariaLabel,
    children,
  }: {
    href: string;
    class?: string;
    ariaLabel?: string;
    children?: import('svelte').Snippet;
  } = $props();

  function handleClick(event: MouseEvent) {
    if (event.defaultPrevented) return;
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) {
      return;
    }
    event.preventDefault();
    router.navigate(href);
    focusMainContent();
  }
</script>

<a {href} class={className} aria-label={ariaLabel} onclick={handleClick}>
  {@render children?.()}
</a>
