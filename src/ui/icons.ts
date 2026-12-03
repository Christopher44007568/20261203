type IconName =
  | "arrow"
  | "check"
  | "chevron"
  | "database"
  | "draft"
  | "folder"
  | "hardDrive"
  | "info"
  | "layers"
  | "lock"
  | "refresh"
  | "shield"
  | "sliders"
  | "spark"
  | "tasks"
  | "warning";

const paths: Record<IconName, string> = {
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  check: '<path d="m5 12 4 4L19 6"/>',
  chevron: '<path d="m9 18 6-6-6-6"/>',
  database:
    '<ellipse cx="12" cy="5" rx="7" ry="3"/><path d="M5 5v6c0 1.7 3.1 3 7 3s7-1.3 7-3V5"/><path d="M5 11v6c0 1.7 3.1 3 7 3s7-1.3 7-3v-6"/>',
  draft:
    '<path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/>',
  folder:
    '<path d="M3 7a2 2 0 0 1 2-2h5l2 2h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/>',
  hardDrive:
    '<path d="M4 6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2Z"/><path d="M4 14h16"/><circle cx="8" cy="17" r=".7"/><circle cx="12" cy="17" r=".7"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8h.01M11 12h1v5h1"/>',
  layers:
    '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 12 9 5 9-5"/><path d="m3 16 9 5 9-5"/>',
  lock:
    '<rect x="5" y="10" width="14" height="10" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/><path d="M12 14v2"/>',
  refresh:
    '<path d="M20 11a8 8 0 1 0-2.3 6.7"/><path d="M20 4v7h-7"/>',
  shield:
    '<path d="M12 3 5.5 6v5c0 4 2.7 7.6 6.5 10 3.8-2.4 6.5-6 6.5-10V6L12 3Z"/><path d="m9 12 2 2 4-4"/>',
  sliders:
    '<path d="M4 6h16M4 12h16M4 18h16"/><circle cx="8" cy="6" r="2"/><circle cx="15" cy="12" r="2"/><circle cx="10" cy="18" r="2"/>',
  spark:
    '<path d="m12 3 1.6 4.9L18 9.5l-4.4 1.6L12 16l-1.6-4.9L6 9.5l4.4-1.6L12 3Z"/><path d="m18.5 15 .7 2.3 2.3.7-2.3.7-.7 2.3-.7-2.3-2.3-.7 2.3-.7.7-2.3Z"/>',
  tasks:
    '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="m8 11 2 2 4-5"/><path d="M8 17h5"/>',
  warning:
    '<path d="m12 3 9 16H3L12 3Z"/><path d="M12 9v4M12 16h.01"/>',
};

export function icon(name: IconName, size = 20, className = ""): string {
  return `<svg class="icon ${className}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name]}</svg>`;
}

export function wordmark(): string {
  return `
    <svg class="brand-mark" width="30" height="30" viewBox="0 0 30 30" aria-hidden="true">
      <path d="M5.5 7.5 15 3l9.5 4.5v15L15 27l-9.5-4.5v-15Z" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <path d="M5.5 7.5 15 12l9.5-4.5M15 12v15" fill="none" stroke="currentColor" stroke-width="1.5"/>
      <circle cx="15" cy="12" r="2.2" fill="currentColor"/>
    </svg>
  `;
}
