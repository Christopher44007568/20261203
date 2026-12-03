<script lang="ts">
  import { currentRoute } from './lib/router'
  import { navigation } from './lib/navigation'
  import SiteHeader from './components/SiteHeader.svelte'
  import SiteFooter from './components/SiteFooter.svelte'
  import HomePage from './pages/HomePage.svelte'
  import StoriesPage from './pages/StoriesPage.svelte'
  import StoryPage from './pages/StoryPage.svelte'
  import SystemPage from './pages/SystemPage.svelte'
  import NotFoundPage from './pages/NotFoundPage.svelte'

  $: route = $currentRoute
  $: nav = $navigation
</script>

<svelte:head>
  <title>{route.title}</title>
</svelte:head>

<a class="skip-link" href="#main-content">跳到主要内容</a>

<SiteHeader {route} />

<main
  id="main-content"
  tabindex="-1"
  data-navigation-mode={nav.mode}
  data-navigation-direction={nav.direction}
  data-navigation-restored={nav.restored}
>
  {#if route.name === 'home'}
    <HomePage />
  {:else if route.name === 'stories'}
    <StoriesPage />
  {:else if route.name === 'story'}
    <StoryPage />
  {:else if route.name === 'system'}
    <SystemPage />
  {:else}
    <NotFoundPage />
  {/if}
</main>

<SiteFooter />

<div class="sr-only" aria-live="polite" aria-atomic="true">
  {nav.mode === 'pop'
    ? `已恢复${nav.to.title}`
    : `已打开${nav.to.title}`}
</div>
