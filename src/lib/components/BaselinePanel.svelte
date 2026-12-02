<script lang="ts">
  import { appState } from '../app-state.svelte';
  import { formatTime } from '../format';

  let baselineLabel = $state('');

  function saveBaseline() {
    const run = appState.selectedRun;
    if (!run) {
      return;
    }
    const name = baselineLabel.trim() || `基线 · ${run.label}`;
    appState.saveAsBaseline(run.id, name);
    baselineLabel = '';
  }
</script>

<div class="panel">
  <div class="section-title">
    <h2>本地基线</h2>
  </div>
  <div class="row wrap" style="margin-bottom:12px">
    <input
      class="grow"
      placeholder="将当前记录另存为基线（名称可选）"
      bind:value={baselineLabel}
      disabled={!appState.selectedRun}
    />
    <button class="primary" onclick={saveBaseline} disabled={!appState.selectedRun}>保存为基线</button>
  </div>
  {#if appState.baselines.length === 0}
    <p class="muted" style="font-size:12px">暂无基线。保存后可在指标表中查看当前记录相对基线的劣化 / 改善。</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>选择</th>
          <th>基线名称</th>
          <th>创建时间</th>
          <th>操作</th>
        </tr>
      </thead>
      <tbody>
        {#each appState.baselines as baseline (baseline.id)}
          <tr>
            <td>
              <input
                type="radio"
                name="baseline"
                style="width:auto"
                checked={appState.selectedBaselineId === baseline.id}
                onchange={() => appState.selectBaseline(baseline.id)}
              />
            </td>
            <td>
              <strong>{baseline.label}</strong>
              {#if baseline.id === appState.selectedBaselineId}
                <span class="badge ok" style="margin-left:8px">对比中</span>
              {/if}
            </td>
            <td class="muted">{formatTime(baseline.createdAt)}</td>
            <td>
              <button class="ghost danger" onclick={() => appState.removeBaseline(baseline.id)}>删除</button>
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
    <div style="margin-top:10px">
      <button class="ghost" onclick={() => appState.selectBaseline(null)}>取消基线对比</button>
    </div>
  {/if}
</div>
