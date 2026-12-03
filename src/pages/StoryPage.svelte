<script lang="ts">
  import { currentRoute } from '../lib/router'
  import { findStory, stories, storySections } from '../lib/data/stories'
  import { markStoryRead } from '../lib/list-state'
  import { navigateBack } from '../lib/navigation'

  let lastMarkedId = ''

  $: story = findStory($currentRoute.params.id)
  $: sections = story ? storySections(story) : []
  $: related = story
    ? stories
        .filter((candidate) => candidate.id !== story.id)
        .slice(story.id === '1' ? 0 : 1, story.id === '1' ? 3 : 4)
    : []
  $: if (story && story.id !== lastMarkedId) {
    lastMarkedId = story.id
    markStoryRead(story.id)
  }
</script>

<div class="page-shell story-page">
  {#if story}
    <nav class="story-breadcrumb" aria-label="面包屑">
      <button id="story-back" class="back-button" type="button" onclick={() => navigateBack('/stories')}>
        <span aria-hidden="true">←</span>
        返回故事库
      </button>
      <span class="story-breadcrumb-meta">{story.issue} / {story.category}</span>
    </nav>

    <article class="story-article" aria-labelledby="story-title">
      <header class="story-header">
        <p class="eyebrow">
          <span>{story.category}</span>
          <span>{story.minutes} MIN READ</span>
        </p>
        <h1 id="story-title" data-page-heading tabindex="-1">{story.title}</h1>
        <p class="story-deck">{story.excerpt}</p>
        <div class="story-byline">
          <span class="author-avatar" aria-hidden="true">{story.author.slice(0, 1)}</span>
          <div>
            <span>撰文 / {story.author}</span>
            <span>2026.{story.publishedAt} · FIELDNOTES {story.issue}</span>
          </div>
          <span class="story-length">约 {story.minutes * 320} 字</span>
        </div>
      </header>

      <figure class="story-figure" id="story-figure" data-scroll-anchor>
        <div class="figure-art" aria-hidden="true">
          <span class="figure-circle circle-a"></span>
          <span class="figure-circle circle-b"></span>
          <span class="figure-line line-a"></span>
          <span class="figure-line line-b"></span>
          <span class="figure-label">OBSERVATION / {story.number}</span>
        </div>
        <figcaption>
          <span>现场图记</span>
          <span>{story.category} · {story.issue}</span>
        </figcaption>
      </figure>

      <blockquote class="story-quote" id="story-quote" data-scroll-anchor>
        <span class="quote-mark" aria-hidden="true">“</span>
        <p>{story.quote}</p>
      </blockquote>

      <div class="story-body">
        {#each sections as section}
          <section id={section.id} data-scroll-anchor class="story-section">
            <span class="section-index" aria-hidden="true">{section.index}</span>
            <div>
              <h2>{section.title}</h2>
              {#each section.paragraphs as paragraph}
                <p>{paragraph}</p>
              {/each}
            </div>
          </section>
        {/each}
      </div>

      <aside class="story-endnote" id="story-endnote" data-scroll-anchor>
        <p class="eyebrow">A NOTE TO CARRY</p>
        <p>
          下次从列表回到这里时，页面会尝试记住这段文字所在的位置。
          如果上方刚好有图片或异步内容加载，锚点也会把阅读位置拉回原处。
        </p>
        <button class="text-link" type="button" onclick={() => navigateBack('/stories')}>
          返回长列表验证
          <span aria-hidden="true">←</span>
        </button>
      </aside>
    </article>

    <section class="related-section" aria-labelledby="related-title">
      <div class="section-heading">
        <div>
          <p class="eyebrow">KEEP READING</p>
          <h2 id="related-title">继续阅读</h2>
        </div>
        <a class="text-link" href="/stories">
          全部故事
          <span aria-hidden="true">→</span>
        </a>
      </div>
      <div class="related-grid">
        {#each related as item}
          <article id={`related-${item.id}`} data-scroll-anchor>
            <a id={`related-story-${item.id}`} href={`/stories/${item.id}`}>
              <span class="related-meta">{item.category} · {item.minutes} 分钟</span>
              <h3>{item.title}</h3>
              <p>{item.excerpt}</p>
              <span class="related-arrow" aria-hidden="true">↗</span>
            </a>
          </article>
        {/each}
      </div>
    </section>
  {:else}
    <section class="missing-story">
      <p class="eyebrow">STORY NOT FOUND</p>
      <h1 data-page-heading tabindex="-1">这篇记录暂时不在这里</h1>
      <p>它可能被移入了另一期，或者链接里的编号不完整。</p>
      <a class="button button-primary" href="/stories">回到故事库</a>
    </section>
  {/if}
</div>
