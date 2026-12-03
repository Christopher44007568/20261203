<script lang="ts">
  import { onMount } from 'svelte'
  import { categories, stories, type CategoryFilter } from '../lib/data/stories'
  import {
    readListPreferences,
    readReadStoryIds,
    saveListPreferences,
  } from '../lib/list-state'

  const saved = readListPreferences()
  let filter: CategoryFilter = saved.filter
  let query = saved.query
  let digestReady = false
  const readIds = readReadStoryIds()

  $: normalizedQuery = query.trim().toLocaleLowerCase('zh-CN')
  $: filteredStories = stories.filter((story) => {
    const matchesCategory = filter === '全部' || story.category === filter
    const matchesQuery =
      normalizedQuery.length === 0 ||
      `${story.title} ${story.excerpt} ${story.category} ${story.author}`
        .toLocaleLowerCase('zh-CN')
        .includes(normalizedQuery)
    return matchesCategory && matchesQuery
  })
  $: saveListPreferences({ filter, query })

  onMount(() => {
    const timer = window.setTimeout(() => {
      digestReady = true
    }, 1_100)

    return () => window.clearTimeout(timer)
  })

  function chooseFilter(nextFilter: CategoryFilter): void {
    filter = nextFilter
  }

  function resetFilters(): void {
    filter = '全部'
    query = ''
  }
</script>

<div class="page-shell stories-page">
  <header class="archive-header">
    <div>
      <p class="eyebrow">THE ARCHIVE / 32 STORIES</p>
      <h1 data-page-heading tabindex="-1">故事库</h1>
    </div>
    <p class="archive-intro">
      从城市的一条长椅，到屏幕上的一个按钮。这里保存我们愿意花时间理解的现场。
    </p>
  </header>

  <div class="digest-slot" aria-live="polite">
    {#if digestReady}
      <section class="async-digest" data-async-content data-async-delay="1100">
        <div class="digest-icon" aria-hidden="true">
          <span></span>
          <span></span>
          <span></span>
        </div>
        <div>
          <p class="digest-kicker">刚刚同步 · 3 条新观察</p>
          <p>
            编辑从本周的来信中补入了一组长椅、夜班公交与旧地图的记录。
          </p>
        </div>
        <span class="digest-time">刚刚</span>
      </section>
    {/if}
  </div>

  <section class="archive-tools" aria-label="筛选故事">
    <div class="filter-row" role="group" aria-label="按主题筛选">
      {#each categories as category}
        <button
          type="button"
          class:active={filter === category}
          aria-pressed={filter === category}
          onclick={() => chooseFilter(category)}
        >
          {category}
        </button>
      {/each}
    </div>

    <label class="search-field">
      <span class="sr-only">搜索故事</span>
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="11" cy="11" r="6.5"></circle>
        <path d="m16 16 4 4"></path>
      </svg>
      <input
        id="stories-search"
        type="search"
        placeholder="搜索标题、作者或关键词"
        bind:value={query}
      />
      {#if query}
        <button
          class="clear-search"
          type="button"
          aria-label="清除搜索"
          onclick={() => (query = '')}
        >
          ×
        </button>
      {/if}
    </label>
  </section>

  <div class="results-row" role="status" aria-live="polite">
    <p>
      {#if filter === '全部' && !query}
        全部记录
      {:else}
        “{filter}” 的筛选结果
      {/if}
      <span>{filteredStories.length} 篇</span>
    </p>
    <p class="return-hint">
      <span class="return-key" aria-hidden="true">↙</span>
      从详情返回时，滚动位置与焦点会回到这里
    </p>
  </div>

  {#if filteredStories.length > 0}
    <ol class="story-list" aria-label="故事列表">
      {#each filteredStories as story, index (story.id)}
        <li>
          <article
            id={`story-${story.id}`}
            class="story-row"
            class:is-read={readIds.has(story.id)}
            data-scroll-anchor
            data-story-id={story.id}
          >
            <a
              id={`story-link-${story.id}`}
              class="story-row-link"
              href={`/stories/${story.id}`}
              aria-label={`阅读《${story.title}》，${story.minutes} 分钟`}
            >
              <span class="story-number" aria-hidden="true">{story.number}</span>
              <span class="story-main">
                <span class="story-meta">
                  <span>{story.category}</span>
                  <span aria-hidden="true">/</span>
                  <span>{story.minutes} 分钟</span>
                  {#if readIds.has(story.id)}
                    <span class="read-mark">已读</span>
                  {/if}
                </span>
                <span class="story-title">{story.title}</span>
                <span class="story-excerpt">{story.excerpt}</span>
              </span>
              <span class="story-side">
                <span class="story-author">文 / {story.author}</span>
                <span class="story-date">{story.publishedAt}</span>
                <span class="story-arrow" aria-hidden="true">↗</span>
              </span>
            </a>
            {#if index === 7 && filter === '全部' && !query}
              <span class="list-break" aria-hidden="true">
                <span>READ SLOWLY</span>
                <span>—</span>
                <span>ISSUE 048</span>
              </span>
            {/if}
          </article>
        </li>
      {/each}
    </ol>
  {:else}
    <div class="empty-state">
      <p class="eyebrow">NO MATCHES</p>
      <h2>没有找到相关记录</h2>
      <p>换一个关键词，或回到全部故事继续浏览。</p>
      <button class="button button-outline" type="button" onclick={resetFilters}>
        清除筛选
      </button>
    </div>
  {/if}

  <section class="archive-end" data-scroll-anchor id="archive-end">
    <p class="eyebrow">END OF ARCHIVE</p>
    <p>你已经来到本期故事的末尾。去首页看看编辑推荐的另一条路径。</p>
    <a class="text-link" id="archive-home-link" href="/">
      返回首页
      <span aria-hidden="true">→</span>
    </a>
  </section>
</div>
