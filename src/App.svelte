<script lang="ts">
  import { onMount } from 'svelte';
  import './app.css';
  import { FIELD_CONFIGS } from './state/config';
  import { createBrowserEngine } from './state/create-browser-engine';
  import { SyncedState } from './state/synced-state.svelte';
  import { PresenceTracker, type PresenceInfo } from './sync/presence';
  import FieldCard from './lib/FieldCard.svelte';
  import PeerPanel from './lib/PeerPanel.svelte';

  let synced = $state<SyncedState>();
  let tracker: PresenceTracker;
  let peers = $state<PresenceInfo[]>([]);

  onMount(() => {
    const engine = createBrowserEngine();
    synced = new SyncedState(engine, FIELD_CONFIGS.map((config) => config.key));
    tracker = new PresenceTracker(engine.nodeId, engine.transport);
    tracker.onChange((next) => (peers = next));

    const applyTheme = () => {
      const theme = String(engine.getValue('theme'));
      document.documentElement.dataset.theme = theme === 'auto'
        ? (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light')
        : theme;
    };
    applyTheme();
    engine.subscribe(applyTheme);

    return () => {
      tracker.dispose();
      engine.dispose();
    };
  });
</script>

<main>
  <header class="header">
    <div>
      <h1>多标签页状态同步</h1>
      <p>Svelte 5 runes · HLC 每字段 LWW 收敛 · BroadcastChannel · 同步/隔离双策略</p>
    </div>
    {#if synced}
      <span class="badge"><span class="dot"></span>{synced.nodeId.slice(0, 8)}</span>
    {/if}
  </header>

  {#if synced}
    <div class="grid">
      {#each FIELD_CONFIGS as config (config.key)}
        <FieldCard {config} field={synced.fields[config.key]} />
      {/each}
      <PeerPanel {peers} selfId={synced.nodeId} />
      <section class="card full">
        <h2>持久化与收敛验证</h2>
        <p class="hint">
          打开多个标签页并发修改；同步字段最终收敛到 HLC 最大的写入，
          隔离字段保留各标签页私有值。关闭来源标签页后，其他页面与 localStorage 仍保留最终值。
        </p>
        <div class="row">
          <button class="danger" onclick={() => synced?.reset()}>重置全部托管数据</button>
        </div>
      </section>
    </div>
  {/if}
</main>
