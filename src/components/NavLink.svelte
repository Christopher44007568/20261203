<script lang="ts">
  import type { RouteDefinition } from '../lib/router/types';
  import { router } from '../lib/router/router.svelte';
  import { focusMainContent } from '../lib/a11y/focus';

  let {
    route,
    href,
    label,
  }: {
    route?: RouteDefinition;
    href: string;
    label: string;
  } = $props();

  const currentPath = $derived(router.state.url.split('?')[0] ?? '/');
  const isActive = $derived.by(() => {
    if (route) {
      if (route.pattern === '/') return currentPath === '/';
      return currentPath === route.pattern || currentPath.startsWith(`${route.pattern}/`);
    }
    return currentPath === href.split('?')[0];
  });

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

<a
  class="nav-link"
  {href}
  onclick={handleClick}
  aria-current={isActive ? 'page' : undefined}
>
  {label}
</a>
