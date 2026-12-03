<script lang="ts">
  import type { Navigation } from '../lib/types'

  export let navigation: Navigation

  $: modeLabel =
    navigation.mode === 'initial'
      ? '首次进入'
      : navigation.mode === 'push'
        ? '站内跳转'
        : navigation.mode === 'replace'
          ? '替换记录'
          : navigation.direction === 'forward'
            ? '浏览器前进'
            : '浏览器后退'
</script>

<span
  class="mode-pill"
  class:restored={navigation.restored}
  data-navigation-mode={navigation.mode}
  data-navigation-direction={navigation.direction}
>
  <span class="mode-dot" aria-hidden="true"></span>
  {modeLabel}
</span>
