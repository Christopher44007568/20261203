<script lang="ts">
  import { budgetFor, compareWithBaseline } from '../budget';
  import { deltaText, formatBudget, formatMetric } from '../format';
  import { METRIC_KEYS, METRIC_META, type Baseline, type MetricValue, type PerfRun } from '../types';
  import StatusBadge from './StatusBadge.svelte';

  let { run, baseline }: { run: PerfRun; baseline: Baseline | null } = $props();

  function delta(page: string, key: (typeof METRIC_KEYS)[number], metric: MetricValue) {
    if (!baseline) {
      return null;
    }
    return compareWithBaseline(baseline.values, page, key, metric);
  }
</script>

<div class="panel">
  <div class="section-title">
    <h2>页面指标与预算判定</h2>
    <span class="muted" style="font-size:12px">预算快照随记录保存，历史判定可复现</span>
  </div>
  {#if run.pages.length === 0}
    <div class="empty-state">当前会话尚未采集到任何页面数据，请在页面上产生交互或等待长任务 / 布局偏移。</div>
  {:else}
    {#each run.pages as pageMetric (pageMetric.page)}
      <div style="margin-bottom:18px">
        <div class="row" style="justify-content:space-between;margin-bottom:8px">
          <h3 style="font-size:14px"><code>{pageMetric.page}</code></h3>
          <span class="muted" style="font-size:12px">
            长任务 {pageMetric.longTaskCount} 次 · 交互 {pageMetric.interactionCount} 次
          </span>
        </div>
        <table>
          <thead>
            <tr>
              <th>指标</th>
              <th>实测值</th>
              <th>预算</th>
              <th>状态</th>
              {#if baseline}<th>相对基线</th>{/if}
              <th>说明</th>
            </tr>
          </thead>
          <tbody>
            {#each METRIC_KEYS as key (key)}
              {@const metric = pageMetric.metrics[key]}
              {@const d = delta(pageMetric.page, key, metric)}
              <tr>
                <td>
                  <strong>{METRIC_META[key].label}</strong>
                </td>
                <td class="metric-value">{formatMetric(key, metric.value)}</td>
                <td class="muted">{formatBudget(key, budgetFor(run.budgetSnapshot, pageMetric.page, key))}</td>
                <td><StatusBadge status={metric.status} /></td>
                {#if baseline}
                  <td>
                    {#if d}
                      <span class="{d.regressed ? 'delta-bad' : 'delta-good'}">
                        {deltaText(d.deltaPct)}（{formatMetric(key, d.baselineValue)} → {formatMetric(key, d.currentValue)}）
                      </span>
                    {:else}
                      <span class="muted">无基线</span>
                    {/if}
                  </td>
                {/if}
                <td class="muted" style="font-size:12px;max-width:280px">{metric.reason || '—'}</td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/each}
  {/if}
</div>
