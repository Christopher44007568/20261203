<script lang="ts">
  import type { Route } from '../lib/types'

  export let route: Route

  const links = [
    { href: '/', label: '首页', name: 'home' },
    { href: '/stories', label: '故事库', name: 'stories' },
    { href: '/system', label: '恢复系统', name: 'system' },
  ]
</script>

<header class="site-header">
  <div class="header-inner">
    <a class="brand" href="/" aria-label="Fieldnotes 首页">
      <span class="brand-mark" aria-hidden="true">
        <span></span>
      </span>
      <span class="brand-name">FIELDNOTES</span>
    </a>

    <nav class="primary-nav" aria-label="主要导航">
      {#each links as link}
        <a
          href={link.href}
          class:active={route.name === link.name ||
            (link.name === 'stories' && route.name === 'story')}
          aria-current={route.name === link.name ||
          (link.name === 'stories' && route.name === 'story')
            ? 'page'
            : undefined}
        >
          {link.label}
        </a>
      {/each}
    </nav>

    <div class="header-meta">
      <span class="pulse" aria-hidden="true"></span>
      <span>ISSUE 048</span>
    </div>
  </div>
</header>
