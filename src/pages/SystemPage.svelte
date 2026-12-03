<script lang="ts">
  import { currentRoute } from '../lib/router'
  import { navigation } from '../lib/navigation'
  import ModePill from '../components/ModePill.svelte'

  $: nav = $navigation
  $: route = $currentRoute
</script>

<div class="page-shell system-page">
  <header class="system-hero">
    <div>
      <p class="eyebrow">NAVIGATION & RESTORATION</p>
      <h1 data-page-heading tabindex="-1">
        回来时，<br /><em>仍在原处。</em>
      </h1>
    </div>
    <div class="system-intro">
      <p>
        这个站点把每一次页面切换都当作一条可恢复的历史记录。它记住滚动锚点、
        键盘焦点，以及列表的筛选状态。
      </p>
      <ModePill navigation={nav} />
    </div>
  </header>

  <section class="status-console" aria-labelledby="status-title" data-scroll-anchor>
    <div class="console-head">
      <p class="eyebrow">LIVE NAVIGATION STATE</p>
      <span class="console-live"><span></span> LIVE</span>
    </div>
    <h2 id="status-title">当前导航</h2>
    <dl class="status-grid">
      <div>
        <dt>来源类型</dt>
        <dd data-live-mode>{nav.mode}</dd>
      </div>
      <div>
        <dt>方向</dt>
        <dd>{nav.direction}</dd>
      </div>
      <div>
        <dt>当前路径</dt>
        <dd>{route.path}</dd>
      </div>
      <div>
        <dt>快照恢复</dt>
        <dd>{nav.restored ? '已启用' : '本次新建'}</dd>
      </div>
    </dl>
    <div class="console-note">
      <span aria-hidden="true">i</span>
      <p>
        首次进入和站内跳转会聚焦页面主标题；浏览器后退会先恢复原触发元素的焦点，
        再把滚动位置对齐到保存的锚点。
      </p>
    </div>
  </section>

  <section class="system-principles" aria-labelledby="principles-title">
    <div class="section-heading">
      <div>
        <p class="eyebrow">THREE ENTRY TYPES</p>
        <h2 id="principles-title">三种进入方式</h2>
      </div>
    </div>

    <div class="mode-grid">
      <article id="system-initial" data-scroll-anchor>
        <span class="mode-number">01</span>
        <p class="mode-tag">INITIAL</p>
        <h3>首次进入</h3>
        <p>
          直接打开链接或刷新页面时没有站内快照。页面回到顶部，并把焦点放到
          <code>h1[data-page-heading]</code>。
        </p>
        <span class="mode-rule">焦点 → 主标题</span>
      </article>
      <article id="system-push" data-scroll-anchor>
        <span class="mode-number">02</span>
        <p class="mode-tag">IN-APP</p>
        <h3>站内跳转</h3>
        <p>
          点击站内链接时，先保存当前滚动、锚点和焦点，再写入新的历史项。
          新页面从顶部开始，并聚焦主标题。
        </p>
        <span class="mode-rule">保存 → 新记录 → 标题</span>
      </article>
      <article id="system-pop" data-scroll-anchor>
        <span class="mode-number">03</span>
        <p class="mode-tag">POPSTATE</p>
        <h3>浏览器后退</h3>
        <p>
          读取目标历史项的快照，恢复出发元素的焦点。滚动先按稳定锚点定位，
          再持续校正异步布局位移。
        </p>
        <span class="mode-rule">焦点 → 锚点 → 校正</span>
      </article>
    </div>
  </section>

  <section class="anchor-explainer" id="system-anchor" data-scroll-anchor aria-labelledby="anchor-title">
    <div class="anchor-copy">
      <p class="eyebrow">ANCHOR STABILIZATION</p>
      <h2 id="anchor-title">异步内容不能带走阅读位置</h2>
      <p>
        普通像素滚动值在内容插入后会失效。恢复器会保存视口顶部附近元素的
        <code>id</code> 与该元素到视口顶部的距离，并在恢复后的 5.5 秒内逐帧对齐。
      </p>
      <p>
        用户一旦滚轮、触摸或按键滚动，校正器立即退出，不会和人的操作争夺页面。
      </p>
    </div>
    <div class="anchor-diagram" aria-label="异步插入内容时锚点保持不动的示意">
      <div class="diagram-row inserted">
        <span>+ 异步插入</span>
        <span>新内容</span>
      </div>
      <span class="diagram-arrow" aria-hidden="true">↓</span>
      <div class="diagram-row anchor-row">
        <span>ANCHOR</span>
        <span>“一张长椅的十二小时”</span>
      </div>
      <span class="diagram-line" aria-hidden="true"></span>
      <p>锚点保持在原来的视口位置</p>
    </div>
  </section>

  <section class="test-route" id="system-test" data-scroll-anchor aria-labelledby="test-title">
    <div>
      <p class="eyebrow">TRY THE FLOW</p>
      <h2 id="test-title">完整测试路径</h2>
    </div>
    <ol>
      <li><span>01</span>进入故事库，向下滚动到列表中部。</li>
      <li><span>02</span>打开任意一篇详情，再等待一秒。</li>
      <li><span>03</span>使用浏览器后退，观察焦点与滚动回到原卡片。</li>
      <li><span>04</span>返回后异步速递插入，锚点仍停在原处。</li>
    </ol>
    <a class="button button-primary" id="system-start-test" href="/stories">
      开始测试
      <span aria-hidden="true">↗</span>
    </a>
  </section>
</div>
