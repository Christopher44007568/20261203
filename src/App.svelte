<script lang="ts">
  import Icon from './lib/Icon.svelte';
  import DiffGrid from './lib/DiffGrid.svelte';
  import DiffDetail from './lib/DiffDetail.svelte';
  import { DiffStore } from './lib/diff-store.svelte';

  const store = new DiffStore();

  function handleWindowKeydown(event: KeyboardEvent): void {
    if (event.altKey && event.key === 'ArrowRight') {
      event.preventDefault();
      store.step(1);
    } else if (event.altKey && event.key === 'ArrowLeft') {
      event.preventDefault();
      store.step(-1);
    }
  }

  function onSearchInput(event: Event): void {
    store.setQuery((event.target as HTMLInputElement).value);
  }
</script>

<svelte:window onkeydown={handleWindowKeydown} />

<div class="app-shell" data-testid="app" lang="zh-CN">
  <header class="topbar">
    <div class="brand">
      <span class="brand-logo"><Icon name="logo" size={24} /></span>
      <div>
        <h1>数据差异网格</h1>
        <p>Svelte 5 + TypeScript · 按行与列对比两个版本的增、删、改</p>
      </div>
    </div>
    <div class="version-cards" data-testid="version-cards">
      <div class="version-card" data-testid="version-a-card">
        <span class="version-tag a">A</span>
        <div>
          <div class="vc-label">{store.dataset.versionA.label}</div>
          <div class="vc-meta">{store.dataset.versionA.rows.length} 行 · {store.dataset.versionA.snapshotAt}</div>
        </div>
      </div>
      <div class="version-card" data-testid="version-b-card">
        <span class="version-tag b">B</span>
        <div>
          <div class="vc-label">{store.dataset.versionB.label}</div>
          <div class="vc-meta">{store.dataset.versionB.rows.length} 行 · {store.dataset.versionB.snapshotAt}</div>
        </div>
      </div>
    </div>
  </header>

  <section class="toolbar" data-testid="toolbar" aria-label="过滤与差异跳转">
    <div class="filter-group" role="group" aria-label="差异类型过滤条件">
      <span class="group-label">过滤</span>
      <button
        type="button"
        class="chip"
        data-testid="filter-all"
        aria-pressed={store.status === 'all'}
        onclick={() => store.setStatus('all')}
      >全部差异<span class="count" data-testid="count-all">{store.counts.all}</span></button>
      <button
        type="button"
        class="chip"
        data-testid="filter-added"
        aria-pressed={store.status === 'added'}
        onclick={() => store.setStatus('added')}
      >新增<span class="count" data-testid="count-added">{store.counts.added}</span></button>
      <button
        type="button"
        class="chip"
        data-testid="filter-removed"
        aria-pressed={store.status === 'removed'}
        onclick={() => store.setStatus('removed')}
      >删除<span class="count" data-testid="count-removed">{store.counts.removed}</span></button>
      <button
        type="button"
        class="chip chip-conflict"
        data-testid="filter-conflict"
        aria-pressed={store.status === 'conflict'}
        onclick={() => store.setStatus('conflict')}
      >冲突<span class="count" data-testid="count-conflict">{store.counts.conflict}</span></button>
      <button
        type="button"
        class="toggle-btn"
        data-testid="conflict-only-toggle"
        aria-pressed={store.isConflictOnly}
        aria-label="只显示冲突：仅展示两个版本共有但内容不一致的行"
        onclick={() => store.toggleConflictOnly()}
      ><Icon name="conflict" size={15} /><span>只显示冲突</span><span class="toggle-dot" aria-hidden="true"></span></button>
    </div>

    <div class="filter-group">
      <label class="search-box">
        <Icon name="search" size={15} />
        <input
          type="search"
          data-testid="search-input"
          aria-label="搜索订单号或任意单元格内容"
          placeholder="搜索订单号 / 客户 / 负责人…"
          value={store.query}
          oninput={onSearchInput}
        />
      </label>
      <label class="check-label">
        <input
          type="checkbox"
          data-testid="include-same-toggle"
          checked={store.includeSame}
          onchange={() => store.toggleIncludeSame()}
        />
        显示相同行
      </label>
    </div>

    <div class="nav-group" role="group" aria-label="差异跳转">
      <button
        type="button"
        class="nav-btn secondary"
        data-testid="prev-diff"
        aria-label="跳转上一处差异"
        disabled={store.navItems.length === 0}
        onclick={() => store.step(-1)}
      ><Icon name="left" size={15} /><span>上一处差异</span></button>
      <div class="counter" data-testid="diff-counter" aria-live="polite" aria-atomic="true">
        第 <strong data-testid="diff-index-current">{store.currentIndex >= 0 ? store.currentIndex + 1 : 0}</strong>
        <span class="counter-sep">/</span>
        <span data-testid="diff-index-total">{store.navItems.length}</span> 处差异
      </div>
      <button
        type="button"
        class="nav-btn"
        data-testid="next-diff"
        aria-label="跳转下一处差异"
        disabled={store.navItems.length === 0}
        onclick={() => store.step(1)}
      ><span>下一处差异</span><Icon name="right" size={15} /></button>
    </div>
  </section>

  <section class="column-bar" data-testid="column-bar" aria-label="列设置">
    <label class="pin-switch" data-testid="pin-toggle-label">
      <input
        type="checkbox"
        data-testid="pin-toggle-input"
        checked={store.pinned}
        onchange={() => store.togglePinned()}
        aria-label="固定标识列订单编号"
      />
      <span class="pin-track" aria-hidden="true"></span>
      <Icon name="pin" size={15} />
      <span>固定标识列（{store.dataset.columns.find((column) => column.key === store.dataset.idColumn)?.label}）</span>
    </label>
    <button type="button" class="text-btn" data-testid="reset-columns" onclick={() => store.resetColumns()}>
      <Icon name="reset" size={14} />重置列顺序
    </button>
    <span class="column-hint"><Icon name="drag" size={15} />拖动表头或使用表头两侧箭头重排列，差异定位不受影响</span>
    <span class="column-order-preview" data-testid="column-order-preview" aria-label="当前列顺序">
      {#each store.columnOrder as key (key)}
        {@const column = store.dataset.columns.find((item) => item.key === key)}
        <span class={`co-tag ${key === store.dataset.idColumn ? 'id-tag' : ''}`} data-testid={`order-tag-${key}`}>
          {column?.label ?? key}
        </span>
      {/each}
    </span>
  </section>

  <main class="content-grid">
    <DiffGrid {store} />
    <DiffDetail {store} />
  </main>

  <footer class="footer-bar">
    <span><span class="kbd">Alt</span> + <span class="kbd">←</span> 上一处差异</span>
    <span><span class="kbd">Alt</span> + <span class="kbd">→</span> 下一处差异</span>
    <span>点击任意差异行可直接定位</span>
    <span>差异身份基于标识列值与列键，切换过滤、重排列均保持索引与位置一致</span>
  </footer>
</div>
