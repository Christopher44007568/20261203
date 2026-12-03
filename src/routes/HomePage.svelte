<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';
  import type { RouteParams } from '../lib/router/types';

  let { data: _data, params: _params }: { data?: unknown; params?: RouteParams } = $props();

  const kinds = [
    {
      tone: 'var(--module)',
      name: '模块加载失败',
      desc: 'ChunkLoadError / 动态 import 失败：只重拉失败模块，保留页面框架。',
    },
    {
      tone: 'var(--forbidden)',
      name: '权限不足',
      desc: '401/403 或路由守卫拒绝：提示身份问题，提权后可重试。',
    },
    {
      tone: 'var(--notfound)',
      name: '资源缺失',
      desc: '404 或业务资源不存在：引导回列表 / 首页。',
    },
    {
      tone: 'var(--unknown)',
      name: '未知异常',
      desc: '未归类的渲染 / 数据异常：统一面板兜底并保留技术详情。',
    },
  ];

  const scenarios = [
    {
      href: '/lab/module-retry',
      tag: 'tag-module',
      tagLabel: '模块加载 · 可恢复',
      icon: 'module' as const,
      title: '失败模块重试恢复',
      desc: '前两次模块加载被注入失败，第三次调用真实动态 import 成功。重试期间页头、导航与页脚始终保留。',
      foot: '进入演练',
    },
    {
      href: '/lab/module-stuck',
      tag: 'tag-module',
      tagLabel: '模块加载 · 持续失败',
      icon: 'alert' as const,
      title: '连续失败与重试封顶',
      desc: '模块始终不可用：初始加载后最多手动重试 3 次，预算耗尽即停止，转为“重新加载整个应用”。',
      foot: '验证熔断',
    },
    {
      href: '/admin',
      tag: 'tag-forbidden',
      tagLabel: '权限不足 403',
      icon: 'shield' as const,
      title: '管理后台权限拦截',
      desc: '默认以访客身份访问 /admin 会得到 403 面板；在页头切换为管理员后点击重试即可进入。',
      foot: '体验权限',
    },
    {
      href: '/projects/999',
      tag: 'tag-not-found',
      tagLabel: '资源缺失 404',
      icon: 'notfound' as const,
      title: '不存在的项目',
      desc: '路由匹配但资源编号 999 不存在，loader 抛出 404；可回退到项目列表或回到首页。',
      foot: '查看 404',
    },
    {
      href: '/lab/unknown',
      tag: 'tag-unknown',
      tagLabel: '未知异常',
      icon: 'alert' as const,
      title: '未分类异常的瞬时恢复',
      desc: '首次数据加载抛出典型未预期错误（读取 undefined 属性），分类为 unknown；重试一次后恢复。',
      foot: '触发异常',
    },
    {
      href: '/dashboard',
      tag: 'tag-success',
      tagLabel: '正常路由',
      icon: 'grid' as const,
      title: '仪表盘对照页面',
      desc: '普通懒加载路由模块 + 异步数据加载，用于确认错误恢复流程之外的正常导航与焦点行为。',
      foot: '打开仪表盘',
    },
  ];
</script>

<section class="hero">
  <h1>路由级错误恢复，让每次失败都有明确出路</h1>
  <p class="lead">
    基于 Svelte 5 + TypeScript 的 History API 路由：懒加载每个路由模块，
    把模块加载失败、权限不足、资源缺失与未知异常统一分类到可访问的错误面板。
    重试只刷新失败模块且保留页面框架；连续失败有上限，焦点与浏览器历史在离开错误页后保持预期。
  </p>
  <div class="hero-actions">
    <RouteLink href="/lab" class="btn btn-primary">
      <Icon name="flask" size={17} />
      <span>进入故障演练</span>
    </RouteLink>
    <RouteLink href="/dashboard" class="btn">
      <Icon name="grid" size={17} />
      <span>查看仪表盘</span>
    </RouteLink>
  </div>
</section>

<div class="section-title">
  <h2>四类错误分类</h2>
  <span>分类器同时识别错误名称、消息特征与 HTTP 状态码 / cause 链</span>
</div>

<div class="kind-legend">
  {#each kinds as kind}
    <div class="legend-item">
      <span class="legend-dot" style={`background:${kind.tone}`}></span>
      <div>
        <strong>{kind.name}</strong>
        <small>{kind.desc}</small>
      </div>
    </div>
  {/each}
</div>

<div class="section-title">
  <h2>可交互演练场景</h2>
  <span>所有故障均在前端可控注入，无需后端</span>
</div>

<div class="scenario-grid">
  {#each scenarios as scenario}
    <RouteLink href={scenario.href} class="scenario-card" ariaLabel={scenario.title}>
      <div class="card-top">
        <span class={`tag ${scenario.tag}`}>
          <Icon name={scenario.icon} size={13} />
          {scenario.tagLabel}
        </span>
      </div>
      <h3>{scenario.title}</h3>
      <p>{scenario.desc}</p>
      <div class="card-foot">
        <span>{scenario.foot}</span>
        <Icon name="arrow-right" size={16} />
      </div>
    </RouteLink>
  {/each}
</div>

<div class="section-title">
  <h2>恢复行为约定</h2>
  <span>重试预算 · 历史 · 焦点</span>
</div>

<div class="card">
  <ul class="meta-list">
    <li>
      <span class="meta-key">重试范围</span>
      <span>仅重新执行当前路由的模块 import 与数据 loader；AppShell 与其他路由不卸载、不重绘。</span>
    </li>
    <li>
      <span class="meta-key">循环防护</span>
      <span>同一轮导航最多手动重试 3 次（<code>MAX_RETRY_ATTEMPTS</code>），新导航自动重置预算；无自动重试循环。</span>
    </li>
    <li>
      <span class="meta-key">浏览器历史</span>
      <span>失败路由保留为当前历史条目，错误本身不额外入栈；「回退」调用 <code>history.back()</code>，无历史时安全回首页。</span>
    </li>
    <li>
      <span class="meta-key">焦点管理</span>
      <span>错误面板挂载即聚焦（<code>role="alert"</code>）；恢复成功或导航后焦点回到 <code>#main-content</code>；封顶时聚焦整应用重载按钮。</span>
    </li>
  </ul>
</div>
