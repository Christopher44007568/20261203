<script lang="ts">
  import { engine, explainId, formatNumber } from '../state';
  import type { NodeExplanation, SelectionEngine } from '../selection/SelectionEngine';

  export let onLocate: (id: string) => void = () => {};

  function buildInfo(id: string | null, current: SelectionEngine): NodeExplanation | null {
    return id ? current.explain(id) : null;
  }

  // Reading $engine makes this recompute after every committed / undone batch.
  $: info = buildInfo($explainId, $engine);
  $: consistent = $engine.isConsistentWithHistory();
  $: recentBatches = [...$engine.undoStack].slice(-6).reverse();

  const stateLabel: Record<string, string> = {
    checked: '全选',
    indeterminate: '半选',
    unchecked: '未选'
  };
</script>

<div class="side-body panel-scroll">
  <div class="explain-body">
    {#if info}
      <section class="explain-card">
        <h4>
          节点溯源
          <span class="state-pill {info.state}">{stateLabel[info.state]}</span>
        </h4>
        <p class="explain-sentence" style="font-weight:700; color:var(--text)">
          {info.name}
          <span style="font-family:var(--mono); font-weight:500; color:var(--text-3); font-size:11.5px">
            · 子树 {formatNumber(info.selectedInSubtree)}/{formatNumber(info.totalInSubtree)}
          </span>
        </p>
        {#each info.sentences as sentence}
          <p class="explain-sentence">{sentence}</p>
        {/each}
        <button type="button" class="btn btn-sm" on:click={() => info && onLocate(info.id)}>在目录树中定位</button>
      </section>

      {#if info.relatedBatches.length > 0}
        <section class="explain-card">
          <h4>相关批次（{info.relatedBatches.length}）</h4>
          {#each info.relatedBatches.slice(-6) as batch (batch.id)}
            <div class="trace-batch">
              <span class="hist-id">#{batch.id}</span>
              <div style="min-width:0">
                <div style="font-weight:650; font-size:12.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">
                  {batch.label}
                </div>
                <div style="color:var(--text-3); font-size:11.5px; font-variant-numeric:tabular-nums">
                  +{formatNumber(batch.added.length)} / −{formatNumber(batch.removed.length)}
                  {#if batch.targetId}
                    · <button
                      type="button"
                      class="btn btn-ghost btn-sm"
                      style="height:auto; padding:0 4px; font-size:11.5px"
                      on:click={() => batch.targetId && onLocate(batch.targetId)}
                    >定位目标</button>
                  {/if}
                </div>
              </div>
            </div>
          {/each}
        </section>
      {/if}

    {/if}

      <section class="explain-card">
        <h4>选择模型如何保证「可解释」</h4>
        <ul class="rule-list">
          <li>勾选父节点 = 对整棵子树提交<strong>一个批次</strong>，批次记录精确到每个节点 id 的 <code>+added</code> / <code>−removed</code> 增量。</li>
          <li>每个节点的复选状态由其子树内已选数量推导：等于总数为<code>全选</code>，为 0 为<code>未选</code>，否则为<code>半选</code>。</li>
          <li>搜索/筛选只改变可见行，不触碰选择集；「全选筛选结果」把匹配节点作为独立批次叠加。</li>
          <li>撤销/重做按批次栈回放；当前显式集合恒等于已应用批次的确定性回放（见下方一致性校验）。</li>
          <li>同一祖先下反复全选/取消后，最终集合只由批次栈的叠加结果决定，可在「历史」中逐批审计、整批撤销。</li>
          <li>点击任意行尾的 <code>?</code> 可查看该节点的状态与最近来源批次。</li>
        </ul>
      </section>

      <section class="explain-card">
        <h4>当前批次栈</h4>
        <p class="explain-sentence">
          {#if consistent}
            <span class="state-pill checked">一致性校验通过</span>
            选择集与 { $engine.undoStack.length } 个已应用批次的回放完全一致。
          {:else}
            <span class="state-pill indeterminate">校验异常</span>
          {/if}
        </p>
        {#if recentBatches.length === 0}
          <p class="explain-sentence" style="color:var(--text-3)">暂无批次，选择集为空。</p>
        {:else}
          {#each recentBatches as batch (batch.id)}
            <div class="trace-batch">
              <span class="hist-id">#{batch.id}</span>
              <div style="min-width:0">
                <div style="font-weight:650; font-size:12.5px; overflow:hidden; text-overflow:ellipsis; white-space:nowrap">
                  {batch.label}
                </div>
                <div style="color:var(--text-3); font-size:11.5px; font-variant-numeric:tabular-nums">
                  +{formatNumber(batch.added.length)} / −{formatNumber(batch.removed.length)}
                </div>
              </div>
            </div>
          {/each}
        {/if}
      </section>
  </div>
</div>
