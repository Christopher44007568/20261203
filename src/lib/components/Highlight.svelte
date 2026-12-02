<script lang="ts">
  export let text: string;
  export let query = '';

  interface Segment {
    value: string;
    hit: boolean;
  }

  function split(text: string, rawQuery: string): Segment[] {
    const q = rawQuery.trim().toLowerCase();
    if (!q) return [{ value: text, hit: false }];
    const lower = text.toLowerCase();
    const segments: Segment[] = [];
    let cursor = 0;
    let hit = lower.indexOf(q, cursor);
    while (hit !== -1) {
      if (hit > cursor) segments.push({ value: text.slice(cursor, hit), hit: false });
      segments.push({ value: text.slice(hit, hit + q.length), hit: true });
      cursor = hit + q.length;
      hit = lower.indexOf(q, cursor);
    }
    if (cursor < text.length) segments.push({ value: text.slice(cursor), hit: false });
    return segments;
  }

  $: segments = split(text, query);
</script>

{#each segments as segment, index (index)}
  {#if segment.hit}<mark>{segment.value}</mark>{:else}{segment.value}{/if}
{/each}
