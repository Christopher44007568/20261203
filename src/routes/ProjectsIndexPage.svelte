<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import RouteLink from '../components/RouteLink.svelte';
  import type { Project } from '../lib/demo/data';
  import type { RouteParams } from '../lib/router/types';

  let { data, params: _params }: { data?: Project[]; params?: RouteParams } = $props();
  const projects = $derived(data ?? []);

  const statusClass: Record<Project['status'], string> = {
    进行中: 'tag-module',
    已交付: 'tag-success',
    规划中: 'tag-not-found',
  };
</script>

<div class="page-head">
  <h1>项目列表</h1>
  <p>点击项目查看详情；试试编号 <code>999</code> 的资源缺失场景。</p>
</div>

<div class="project-list">
  {#each projects as project (project.id)}
    <RouteLink href={`/projects/${project.id}`} class="project-row">
      <span class="project-id">#{project.id}</span>
      <span>
        <h3>{project.name}</h3>
        <span class="meta">{project.owner} · 更新于 {project.updatedAt}</span>
        <span class="progress-track" aria-hidden="true">
          <span class="progress-fill" style={`width:${project.progress}%`}></span>
        </span>
      </span>
      <span class="tag {statusClass[project.status]}">{project.status} · {project.progress}%</span>
    </RouteLink>
  {/each}

  <RouteLink href="/projects/999" class="project-row" ariaLabel="打开不存在的项目 999">
    <span class="project-id" style="background:var(--notfound-soft);color:var(--notfound)">999</span>
    <span>
      <h3>不存在的项目 #999</h3>
      <span class="meta">用于触发 404 资源缺失错误面板</span>
    </span>
    <span class="tag tag-not-found"><Icon name="notfound" size={13} /> 404</span>
  </RouteLink>
</div>
