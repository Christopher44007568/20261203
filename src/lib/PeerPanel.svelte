<script lang="ts">
  import type { PresenceInfo } from '../sync/presence';

  let props: {
    peers: PresenceInfo[];
    selfId: string;
  } = $props();
</script>

<section class="card full">
  <h2>在线标签页（{props.peers.length}）</h2>
  <p class="hint">心跳探测；关闭来源标签页不会删除 localStorage 中的最终值。</p>
  <div class="peers">
    {#each props.peers as peer (peer.nodeId)}
      <div class="peer {peer.nodeId === props.selfId ? 'self' : ''}">
        <span>{peer.nodeId === props.selfId ? '当前标签页' : '远端标签页'}</span>
        <code>{peer.nodeId}</code>
      </div>
    {/each}
  </div>
</section>
