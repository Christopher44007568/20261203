<script lang="ts">
  import { featuredStories } from '../lib/data/stories'

  const cover = featuredStories[0]
  const supporting = featuredStories.slice(1)
</script>

<div class="page-shell home-page">
  <section class="home-hero" aria-labelledby="home-title">
    <div class="hero-copy">
      <p class="eyebrow">
        <span>FIELD NOTES / 048</span>
        <span>关于注意力与空间</span>
      </p>
      <h1 id="home-title" data-page-heading tabindex="-1">
        让注意力<br />
        <em>有处可归。</em>
      </h1>
      <p class="hero-deck">
        一份不追赶热点的独立刊物。我们走进街道、工作台与普通人的日常，
        记录那些值得被慢慢看见的细节。
      </p>
      <div class="hero-actions">
        <a class="button button-primary" id="home-enter-library" href="/stories">
          进入故事库
          <span aria-hidden="true">↗</span>
        </a>
        <a class="text-link" href="/system">
          看看恢复机制
          <span aria-hidden="true">→</span>
        </a>
      </div>
      <dl class="hero-stats">
        <div>
          <dt>32</dt>
          <dd>篇现场记录</dd>
        </div>
        <div>
          <dt>06</dt>
          <dd>位长期作者</dd>
        </div>
        <div>
          <dt>0</dt>
          <dd>个算法推荐</dd>
        </div>
      </dl>
    </div>

    <aside class="cover-story" aria-label="本期封面故事">
      <a
        class="cover-link"
        id="home-cover-story"
        href={`/stories/${cover.id}`}
        data-scroll-anchor
      >
        <span class="cover-issue">COVER STORY · NO.048</span>
        <span class="cover-art" aria-hidden="true">
          <span class="orbit orbit-one"></span>
          <span class="orbit orbit-two"></span>
          <span class="cover-sun"></span>
          <span class="cover-caption">停 · 留</span>
        </span>
        <span class="cover-copy">
          <span class="cover-category">{cover.category} / {cover.minutes} 分钟</span>
          <strong>{cover.title}</strong>
          <span>{cover.excerpt}</span>
        </span>
        <span class="cover-foot">
          <span>文 / {cover.author}</span>
          <span class="round-arrow" aria-hidden="true">↗</span>
        </span>
      </a>
    </aside>
  </section>

  <div class="rule-row" aria-hidden="true">
    <span>慢阅读</span>
    <span>长期主义</span>
    <span>具体生活</span>
    <span>独立出版</span>
  </div>

  <section class="featured-section" aria-labelledby="featured-title">
    <div class="section-heading">
      <div>
        <p class="eyebrow">EDITOR'S PICKS</p>
        <h2 id="featured-title">本周值得停留</h2>
      </div>
      <a class="text-link" href="/stories">
        全部故事
        <span aria-hidden="true">→</span>
      </a>
    </div>

    <div class="feature-grid">
      {#each supporting as story, index}
        <article
          class="feature-card"
          id={`home-feature-${story.id}`}
          data-scroll-anchor
        >
          <a id={`home-feature-link-${story.id}`} href={`/stories/${story.id}`}>
            <span class="feature-index">0{index + 2}</span>
            <span class="feature-meta">{story.category} · {story.minutes} 分钟</span>
            <h3>{story.title}</h3>
            <p>{story.excerpt}</p>
            <span class="feature-author">文 / {story.author}</span>
            <span class="feature-arrow" aria-hidden="true">↗</span>
          </a>
        </article>
      {/each}
      <article class="feature-card feature-note" data-scroll-anchor>
        <div>
          <span class="feature-index">03</span>
          <p class="feature-note-label">编辑手记</p>
          <blockquote>
            “恢复不是回到过去，<br />是让阅读重新接上。”
          </blockquote>
          <a class="text-link" id="home-system-link" href="/system">
            阅读设计说明
            <span aria-hidden="true">→</span>
          </a>
        </div>
      </article>
    </div>
  </section>

  <section class="home-manifesto" id="home-manifesto" data-scroll-anchor>
    <p class="manifesto-number">01 — 04</p>
    <div class="manifesto-copy">
      <p class="eyebrow">WHY WE MAKE THIS</p>
      <h2>信息可以很快，<br />理解不必如此。</h2>
    </div>
    <div class="manifesto-body">
      <p>
        我们不把“读完”当作目标。一篇记录可以在任何时刻被放下，也应该在回来时，
        恰好停在离开的地方。
      </p>
      <p>
        因此，这个网站认真处理两件常被忽略的事：你读到哪里，以及键盘焦点在哪里。
        它们共同构成阅读的连续性。
      </p>
      <a class="button button-outline" id="home-open-list" href="/stories">
        从长列表开始体验
        <span aria-hidden="true">↗</span>
      </a>
    </div>
  </section>
</div>
