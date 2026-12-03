<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';
  import type { Project } from '../lib/demo/data';
  import type { RouteParams } from '../lib/router/types';

  let { data, params }: { data?: Project; params?: RouteParams } = $props();
  const project = $derived(data ?? null);
</script>

<div class="page-head">
  <RouteLink href="/projects" class="btn btn-ghost btn-sm" ariaLabel="返回项目列表">
    <Icon name="back" size={15} />
    <span>返回项目列表</span>
  </RouteLink>
</div>

{#if project}
  <div class="detail-grid">
    <section class="card">
      <div class="error-kind-row">
        <span class="tag tag-success">{project.status}</span>
        <span class="tag tag-unknown">项目 #{project.id}</span>
      </div>
      <h1 style="font-size:26px">{project.name}</h1>
      <p style="color:var(--muted)">{project.summary}</p>
      <div style="margin-top:18px">
        <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;margin-bottom:6px">
          <span>完成进度</span>
          <span>{project.progress}%</span>
        </div>
        <span class="progress-track" style="width:100%;max-width:none;height:10px">
          <span class="progress-fill" style={`width:${project.progress}%`}></span>
        </span>
      </div>
      <div class="page-actions">
        <RouteLink href="/projects/999" class="btn">
          <Icon name="notfound" size={16} />
          <span>试试缺失资源 #999</span>
        </RouteLink>
        <RouteLink href="/" class="btn btn-ghost">
          <Icon name="home" size={16} />
          <span>回到首页</span>
        </RouteLink>
      </div>
    </section>

    <aside class="card">
      <h2 style="font-size:16px">项目信息</h2>
      <ul class="meta-list">
        <li><span class="meta-key">负责人</span><strong>{project.owner}</strong></li>
        <li><span class="meta-key">编号</span><code>#{project.id}</code></li>
        <li><span class="meta-key">最近更新</span><span>{project.updatedAt}</span></li>
        <li><span class="meta-key">路由参数</span><code>{JSON.stringify(params)}</code></li>
      </ul>
    </aside>
  </div>
{:else}
  <div class="card">项目数据缺失（正常情况下 loader 已抛出 404，不会渲染到这里）。</div>
{/if}
