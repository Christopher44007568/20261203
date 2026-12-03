<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';

  const labs = [
    {
      href: '/lab/module-retry',
      tag: 'tag-module',
      label: '模块加载失败 · 可恢复',
      icon: 'module' as const,
      title: '重试只刷新失败模块',
      desc: '加载器前两次拒绝并模拟 ChunkLoadError，第三次成功。观察错误面板 → 重试 → 页面恢复，外壳不卸载。',
    },
    {
      href: '/lab/module-stuck',
      tag: 'tag-module',
      label: '模块加载失败 · 持续',
      icon: 'alert' as const,
      title: '连续失败不再无限循环',
      desc: '加载器始终拒绝。连续 3 次重试后按钮进入封顶态，出现“重新加载整个应用”，重试预算不会重置。',
    },
    {
      href: '/lab/unknown',
      tag: 'tag-unknown',
      label: '未知异常 · 瞬时',
      icon: 'alert' as const,
      title: '未分类异常兜底',
      desc: '数据 loader 首次抛出没有任何已知特征的 Error，分类为 unknown；重试一次后成功。',
    },
    {
      href: '/admin',
      tag: 'tag-forbidden',
      label: '权限不足 403',
      icon: 'shield' as const,
      title: '提权后重试',
      desc: '访客身份触发 403；到页头切换为管理员，再回到错误面板点击重试，loader 重新鉴权并放行。',
    },
    {
      href: '/projects/999',
      tag: 'tag-not-found',
      label: '资源缺失 404',
      icon: 'notfound' as const,
      title: '资源不存在',
      desc: '路由匹配但资源缺失，loader 抛出 ResourceNotFoundError；回退与首页按钮验证历史与焦点。',
    },
  ];
</script>

<div class="page-head">
  <h1>故障演练场</h1>
  <p>每个场景都对应一类路由错误；建议按顺序体验：触发 → 识别分类 → 重试 / 回退 / 首页。</p>
</div>

<div class="scenario-grid">
  {#each labs as lab}
    <RouteLink href={lab.href} class="scenario-card" ariaLabel={lab.title}>
      <div class="card-top">
        <span class={`tag ${lab.tag}`}>
          <Icon name={lab.icon} size={13} />
          {lab.label}
        </span>
      </div>
      <h3>{lab.title}</h3>
      <p>{lab.desc}</p>
      <div class="card-foot">
        <span>开始演练</span>
        <Icon name="arrow-right" size={16} />
      </div>
    </RouteLink>
  {/each}
</div>

<div class="inline-note">
  <Icon name="flask" size={18} />
  <span>
    故障由 <code>src/lib/demo/faults.svelte.ts</code> 注入，错误信号模仿浏览器真实的
    “Failed to fetch dynamically imported module”；生产环境中同样的分类与重试链路直接作用于真实动态 import。
  </span>
</div>
