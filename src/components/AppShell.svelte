<script lang="ts">
  import Icon from './Icon.svelte';
  import NavLink from './NavLink.svelte';
  import { navRoutes } from '../lib/routes';
  import { auth } from '../lib/demo/auth.svelte';
  import { router } from '../lib/router/router.svelte';

  let { children }: { children?: import('svelte').Snippet } = $props();
</script>

<a class="skip-link" href="#main-content" onclick={(e) => {
  e.preventDefault();
  document.getElementById('main-content')?.focus();
}}>跳到主内容</a>

<div class="app-shell">
  <header class="site-header">
    <div class="header-inner">
      <a class="brand" href="/" onclick={(e) => {
        if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        e.preventDefault();
        router.goHome();
      }}>
        <span class="brand-mark"><Icon name="logo" size={20} /></span>
        <span>RouteGuard 路由恢复</span>
      </a>

      <nav class="main-nav" aria-label="主导航">
        {#each navRoutes as route (route.name)}
          <NavLink route={route} href={route.pattern === '/' ? '/' : route.pattern} label={route.title.split(' · ')[0]} />
        {/each}
      </nav>

      <span class="header-spacer"></span>

      <div class="role-switch" aria-label="演示身份切换">
        <span>演示身份</span>
        <div class="role-segment" role="group" aria-label="切换当前角色">
          <button
            type="button"
            aria-pressed={auth.role === 'viewer'}
            onclick={() => auth.setRole('viewer')}
          >访客</button>
          <button
            type="button"
            aria-pressed={auth.role === 'admin'}
            onclick={() => auth.setRole('admin')}
          >管理员</button>
        </div>
      </div>
    </div>
  </header>

  <main id="main-content" class="shell-main" tabindex="-1">
    {@render children?.()}
  </main>

  <footer class="site-footer">
    <div class="footer-inner">
      <span>RouteGuard · Svelte 5 + TypeScript 路由级错误恢复</span>
      <span class="dot" aria-hidden="true"></span>
      <span>四类故障分类 · 单模块重试 · 最多 3 次 · 焦点与历史可预期</span>
    </div>
  </footer>
</div>
