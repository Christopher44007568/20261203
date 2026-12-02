<script lang="ts">
  import { appState } from '../app-state.svelte';
  import { formatBudget } from '../format';
  import { METRIC_KEYS, METRIC_META, type BudgetConfig, type MetricKey } from '../types';
  import { deepClone } from '../json';

  let draft = $state<BudgetConfig>(deepClone(appState.budget));
  let saved = $state(false);

  function syncDraft() {
    draft = deepClone(appState.budget);
  }

  function save() {
    appState.saveBudget(deepClone(draft));
    saved = true;
    setTimeout(() => (saved = false), 1800);
  }

  function updateDefault(key: MetricKey, value: string) {
    const num = Number(value);
    if (Number.isFinite(num) && num >= 0) {
      draft.defaults[key] = num;
    }
  }
</script>

<div class="panel">
  <div class="section-title">
    <h2>性能预算配置</h2>
    <div class="row">
      {#if saved}<span style="color:var(--ok);font-size:12px">已保存到浏览器</span>{/if}
      <button onclick={syncDraft}>重置</button>
      <button class="primary" onclick={save}>保存预算</button>
    </div>
  </div>
  <p class="muted" style="font-size:12px;margin-top:0">
    预算保存在 localStorage，每次开始采集时快照进测试记录；修改预算不会改变历史记录的判定结果。
  </p>
  <table>
    <thead>
      <tr>
        <th>指标</th>
        <th>默认预算</th>
        <th>当前值</th>
        <th>说明</th>
      </tr>
    </thead>
    <tbody>
      {#each METRIC_KEYS as key (key)}
        <tr>
          <td><strong>{METRIC_META[key].label}</strong></td>
          <td style="max-width:140px">
            <input
              type="number"
              min="0"
              step={METRIC_META[key].unit === 'score' ? '0.01' : '10'}
              value={draft.defaults[key]}
              oninput={(event) => updateDefault(key, event.currentTarget.value)}
            />
          </td>
          <td class="muted">{formatBudget(key, appState.budget.defaults[key])}</td>
          <td class="muted" style="font-size:12px">{METRIC_META[key].description}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
