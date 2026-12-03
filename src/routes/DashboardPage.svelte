<script lang="ts">
  import Icon from '../components/Icon.svelte';
  import type { DashboardStats } from '../lib/demo/data';
  import type { RouteParams } from '../lib/router/types';

  let { data, params: _params }: { data?: DashboardStats; params?: RouteParams } = $props();

  const stats = $derived(data ?? null);
  const maxWeekly = $derived(stats ? Math.max(...stats.weekly.map((item) => item.value)) : 1);
  const maxKind = $derived(stats ? Math.max(...stats.failureKinds.map((item) => item.count)) : 1);
</script>

<div class="page-head">
  <h1>恢复运营仪表盘</h1>
  <p>正常懒加载路由示例：模块 chunk 与数据 loader 均成功后渲染。</p>
</div>

{#if stats}
  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">路由模块总数</div>
      <div class="stat-value">{stats.routeModules}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">今日成功恢复</div>
      <div class="stat-value" style="color: var(--success)">{stats.recoveredToday}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">故障分类覆盖</div>
      <div class="stat-value">4</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">重试上限</div>
      <div class="stat-value">3<span style="font-size:15px;color:var(--faint)"> 次/轮</span></div>
    </div>
  </div>

  <div class="panel-grid">
    <section class="card">
      <h2 style="font-size:17px">本周恢复事件</h2>
      <div class="bars" role="img" aria-label="本周每日恢复事件柱状图">
        {#each stats.weekly as day}
          <div class="bar-col">
            <span style="font-size:11px;color:var(--muted);font-weight:700">{day.value}</span>
            <div class="bar" style={`height:${(day.value / maxWeekly) * 130}px`}></div>
            <span class="bar-label">{day.day}</span>
          </div>
        {/each}
      </div>
    </section>

    <section class="card">
      <h2 style="font-size:17px">故障类型分布</h2>
      <ul class="breakdown-list">
        {#each stats.failureKinds as item}
          <li class="breakdown-row">
            <span>{item.kind}</span>
            <span class="breakdown-track">
              <span class="breakdown-fill" style={`width:${(item.count / maxKind) * 100}%`}></span>
            </span>
            <span>{item.count}</span>
          </li>
        {/each}
      </ul>
      <div class="inline-note" style="margin-bottom:0">
        <Icon name="check" size={18} />
        <span>该页面本身是一个独立懒加载 chunk；从错误页重试恢复时不会重新挂载外壳。</span>
      </div>
    </section>
  </div>
{:else}
  <div class="card">数据未就绪。</div>
{/if}
