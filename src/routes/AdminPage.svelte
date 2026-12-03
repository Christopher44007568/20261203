<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import { auth } from '../lib/demo/auth.svelte';
  import type { RouteParams } from '../lib/router/types';

  interface AdminData {
    members: { name: string; role: string; lastActive: string }[];
    guardedMetric: string;
  }

  let { data, params: _params }: { data?: AdminData; params?: RouteParams } = $props();
  const admin = $derived(data ?? null);
</script>

<div class="page-head">
  <h1>管理控制台</h1>
  <p>该路由的 loader 会校验当前身份；访客访问将得到 403 错误面板。</p>
</div>

{#if admin}
  <div class="inline-note">
    <Icon name="check" size={18} />
    <span>{admin.guardedMetric} 当前角色：<strong>{auth.role}</strong>（可在页头切换）。</span>
  </div>

  <section class="card">
    <h2 style="font-size:17px">成员与权限</h2>
    <table class="admin-table">
      <thead>
        <tr>
          <th>成员</th>
          <th>角色</th>
          <th>最近活跃</th>
        </tr>
      </thead>
      <tbody>
        {#each admin.members as member (member.name)}
          <tr>
            <td><strong>{member.name}</strong></td>
            <td><span class="tag tag-forbidden">{member.role}</span></td>
            <td style="color:var(--muted)">{member.lastActive}</td>
          </tr>
        {/each}
      </tbody>
    </table>
  </section>
{:else}
  <div class="card">权限数据未加载。</div>
{/if}
