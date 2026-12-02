<script lang="ts">
  import type { PauseSegment } from '../pauser/types';
  import { formatClock, formatPaused } from '../format';
  import ReasonBadge from './ReasonBadge.svelte';

  let { segments }: { segments: readonly PauseSegment[] } = $props();
  const reversed = $derived([...segments].reverse());
</script>

<div class="panel">
  <h2>暂停日志（{segments.length}）</h2>
  {#if segments.length === 0}
    <p class="empty">暂无暂停记录</p>
  {:else}
    <table>
      <thead>
        <tr>
          <th>原因</th>
          <th>开始</th>
          <th>恢复</th>
          <th>扣除时长</th>
        </tr>
      </thead>
      <tbody>
        {#each reversed as segment (segment.startMono)}
          <tr>
            <td><ReasonBadge reason={segment.reason} /></td>
            <td>{formatClock(segment.startWall)}</td>
            <td>{formatClock(segment.endWall)}</td>
            <td>
              {segment.endMono === null
                ? '进行中…'
                : `${formatPaused(segment.chargedMs)}（墙钟 ${formatPaused(
                    segment.endWall! - segment.startWall,
                  )}）`}
            </td>
          </tr>
        {/each}
      </tbody>
    </table>
  {/if}
</div>

<style>
  .empty {
    color: var(--muted);
    font-size: 13px;
  }
</style>
