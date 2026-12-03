<script lang="ts">
  /** 轻量内联 SVG 图标集（stroke 风格，currentColor 着色）。 */
  type IconName =
    | 'home'
    | 'back'
    | 'retry'
    | 'module'
    | 'shield'
    | 'notfound'
    | 'alert'
    | 'logo'
    | 'grid'
    | 'folder'
    | 'flask'
    | 'reload'
    | 'check'
    | 'arrow-right';

  let {
    name,
    size = 22,
    strokeWidth = 1.9,
  }: {
    name: IconName;
    size?: number;
    strokeWidth?: number;
  } = $props();

  const paths: Record<IconName, string[]> = {
    home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M9.5 21v-6h5v6'],
    back: ['M15 18l-6-6 6-6', 'M9 12h12'],
    retry: [
      'M20 12a8 8 0 1 1-2.34-5.66',
      'M20 4v4h-4',
    ],
    module: [
      'M12 2 3 7v10l9 5 9-5V7l-9-5Z',
      'M3 7l9 5 9-5',
      'M12 12v10',
    ],
    shield: ['M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3Z', 'M9 12l2 2 4-4'],
    notfound: [
      'M4 7a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7Z',
      'M9.5 11.5l5 5',
      'M14.5 11.5l-5 5',
    ],
    alert: [
      'M12 3 2.5 20h19L12 3Z',
      'M12 10v4.5',
      'M12 17.5h.01',
    ],
    logo: [
      'M12 2 3 7v10l9 5 9-5V7l-9-5Z',
      'M8 12h8',
      'M12 8v8',
    ],
    grid: [
      'M4 4h7v7H4z',
      'M13 4h7v7h-7z',
      'M4 13h7v7H4z',
      'M13 13h7v7h-7z',
    ],
    folder: [
      'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z',
    ],
    flask: [
      'M9 3h6',
      'M10 3v6L4.5 18a2 2 0 0 0 1.7 3h11.6a2 2 0 0 0 1.7-3L14 9V3',
      'M7.5 15h9',
    ],
    reload: [
      'M21 12a9 9 0 1 1-2.64-6.36',
      'M21 3v6h-6',
    ],
    check: ['M20 6 9 17l-5-5'],
    'arrow-right': ['M4 12h16', 'M13 6l6 6-6 6'],
  };
</script>

<svg
  width={size}
  height={size}
  viewBox="0 0 24 24"
  fill="none"
  stroke="currentColor"
  stroke-width={strokeWidth}
  stroke-linecap="round"
  stroke-linejoin="round"
  aria-hidden="true"
  focusable="false"
>
  {#each paths[name] as d}
    <path {d} />
  {/each}
</svg>
