import { css } from 'lit';

export const tokens = css`
  :host {
    --bg: #f4f7fb;
    --surface: #ffffff;
    --surface-soft: #f8fafc;
    --border: #d8e0ea;
    --border-strong: #b9c6d6;
    --text: #172033;
    --text-soft: #526174;
    --text-faint: #7b899c;
    --primary: #2457d6;
    --primary-soft: #e8efff;
    --primary-strong: #1741a8;
    --accent: #0f766e;
    --warning: #b45309;
    --danger: #b42318;
    --drop-before: #2457d6;
    --drop-after: #2457d6;
    --drop-inside: #0f766e;
    --shadow: 0 18px 48px rgba(23, 32, 51, 0.12);
    --radius-lg: 18px;
    --radius-md: 12px;
    --radius-sm: 8px;
    --font-sans: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, -apple-system,
      BlinkMacSystemFont, "Segoe UI", sans-serif;
    --font-mono: "SFMono-Regular", "Cascadia Code", Consolas, monospace;
  }
`;

export const outlineStyles = css`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  ${tokens}
  :host {
    display: flex;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .panel {
    display: flex;
    flex-direction: column;
    width: 100%;
    min-width: 0;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .toolbar {
    display: grid;
    gap: 10px;
    padding: 14px 14px 10px;
    border-bottom: 1px solid var(--border);
    background: linear-gradient(180deg, #ffffff, #f8fafc);
  }

  .search-field {
    position: relative;
    display: block;
  }

  .search-input {
    width: 100%;
    height: 42px;
    padding: 0 74px 0 40px;
    border: 1px solid var(--border-strong);
    border-radius: 999px;
    outline: none;
    background: var(--surface-soft);
    color: var(--text);
    font: inherit;
    font-size: 14px;
    transition: border-color 140ms ease, box-shadow 140ms ease, background 140ms ease;
  }

  .search-input::placeholder {
    color: var(--text-faint);
  }

  .search-input:focus-visible {
    border-color: var(--primary);
    background: #fff;
    box-shadow: 0 0 0 3px rgba(36, 87, 214, 0.16);
  }

  .search-icon {
    position: absolute;
    left: 15px;
    top: 50%;
    transform: translateY(-50%);
    color: var(--text-faint);
    pointer-events: none;
    font-size: 16px;
  }

  .clear-search {
    position: absolute;
    right: 8px;
    top: 50%;
    transform: translateY(-50%);
    width: 28px;
    height: 28px;
    border: 0;
    border-radius: 50%;
    background: #e2e8f0;
    color: var(--text-soft);
    cursor: pointer;
    font-size: 18px;
    line-height: 1;
  }

  .clear-search:hover {
    background: #cbd5e1;
    color: var(--text);
  }

  .actions {
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }

  .tool-button {
    height: 30px;
    padding: 0 10px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: #fff;
    color: var(--text-soft);
    font: inherit;
    font-size: 12px;
    font-weight: 650;
    cursor: pointer;
  }

  .tool-button:hover {
    border-color: var(--primary);
    color: var(--primary);
    background: var(--primary-soft);
  }

  .tool-button:focus-visible,
  .clear-search:focus-visible,
  .tree-row:focus-visible {
    outline: 3px solid rgba(36, 87, 214, 0.28);
    outline-offset: -2px;
  }

  .meta {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    padding: 8px 16px;
    color: var(--text-faint);
    font-size: 12px;
    border-bottom: 1px solid #eef2f7;
    background: var(--surface-soft);
  }

  .meta strong {
    color: var(--primary-strong);
    font-weight: 750;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  .outline-scroll {
    flex: 1;
    min-height: 0;
    overflow: auto;
    padding: 8px;
    scrollbar-gutter: stable;
    overscroll-behavior: contain;
  }

  .outline-tree {
    display: block;
    padding: 2px;
  }

  .tree-row {
    position: relative;
    display: flex;
    align-items: center;
    min-height: 34px;
    gap: 4px;
    padding: 3px 8px 3px 0;
    border: 1px solid transparent;
    border-radius: var(--radius-sm);
    color: var(--text);
    cursor: pointer;
    user-select: none;
  }

  .tree-row:hover {
    background: #f1f5fb;
  }

  .tree-row.is-active {
    background: var(--primary-soft);
    border-color: rgba(36, 87, 214, 0.28);
    color: var(--primary-strong);
    font-weight: 700;
  }

  .tree-row.is-dragging {
    opacity: 0.42;
  }

  .row-indent {
    flex: 0 0 auto;
    height: 1px;
  }

  .caret {
    flex: 0 0 20px;
    width: 20px;
    height: 24px;
    padding: 0;
    border: 0;
    border-radius: 6px;
    background: transparent;
    color: var(--text-faint);
    font-size: 12px;
    cursor: pointer;
  }

  .caret:hover {
    background: rgba(36, 87, 214, 0.12);
    color: var(--primary);
  }

  .drag-grip {
    flex: 0 0 18px;
    width: 18px;
    color: #a3b0c2;
    font-size: 14px;
    letter-spacing: -2px;
    cursor: grab;
    touch-action: none;
  }

  .drag-grip:active {
    cursor: grabbing;
  }

  .row-title {
    min-width: 0;
    flex: 1 1 auto;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    font-size: 13.5px;
    line-height: 1.45;
  }

  .row-level {
    flex: 0 0 auto;
    padding: 1px 6px;
    border-radius: 999px;
    background: #eef2f7;
    color: var(--text-faint);
    font-family: var(--font-mono);
    font-size: 10px;
    font-weight: 700;
  }

  .is-active .row-level {
    background: var(--primary);
    color: #fff;
  }

  mark.search-mark {
    padding: 0 2px;
    border-radius: 4px;
    background: #fde68a;
    color: #78350f;
  }

  .tree-row.drop-before::before,
  .tree-row.drop-after::after {
    content: "";
    position: absolute;
    left: calc(var(--depth, 0) * 18px + 34px);
    right: 8px;
    height: 3px;
    border-radius: 999px;
    background: var(--drop-before);
    pointer-events: none;
    box-shadow: 0 0 0 2px rgba(36, 87, 214, 0.14);
  }

  .tree-row.drop-before::before {
    top: -2px;
  }

  .tree-row.drop-after::after {
    bottom: -2px;
  }

  .tree-row.drop-inside {
    border-color: var(--drop-inside);
    background: rgba(15, 118, 110, 0.12);
    box-shadow: inset 0 0 0 2px rgba(15, 118, 110, 0.22);
  }

  .tree-row.is-invalid.drop-before::before,
  .tree-row.is-invalid.drop-after::after {
    background: var(--danger);
    box-shadow: 0 0 0 2px rgba(180, 35, 24, 0.14);
  }

  .tree-row.is-invalid.drop-inside {
    border-color: var(--danger);
    background: rgba(180, 35, 24, 0.1);
    box-shadow: inset 0 0 0 2px rgba(180, 35, 24, 0.2);
  }

  .empty-state {
    padding: 42px 18px;
    text-align: center;
    color: var(--text-faint);
    font-size: 14px;
  }

  .key-hint {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    align-items: center;
    gap: 6px 10px;
    padding: 8px 16px 12px;
    color: var(--text-faint);
    font-size: 11.5px;
    line-height: 1.6;
    border-top: 1px solid #eef2f7;
    background: var(--surface-soft);
  }

  .key-hint-group {
    display: inline-flex;
    align-items: center;
    gap: 3px;
    white-space: nowrap;
  }

  .key-hint-grip {
    color: var(--text-soft);
    letter-spacing: -2px;
  }

  kbd {
    padding: 1px 5px;
    border: 1px solid var(--border-strong);
    border-bottom-width: 2px;
    border-radius: 5px;
    background: #fff;
    color: var(--text-soft);
    font-family: var(--font-mono);
    font-size: 10px;
  }
`;

export const documentStyles = css`
  *,
  *::before,
  *::after {
    box-sizing: border-box;
  }
  ${tokens}
  :host {
    display: block;
    min-width: 0;
    min-height: 0;
    height: 100%;
  }

  .document-card {
    height: 100%;
    min-height: 0;
    overflow: hidden;
    border: 1px solid var(--border);
    border-radius: var(--radius-lg);
    background: var(--surface);
    box-shadow: var(--shadow);
  }

  .document-scroll {
    height: 100%;
    overflow-y: auto;
    overflow-x: hidden;
    scroll-behavior: auto;
    overscroll-behavior: contain;
    scrollbar-gutter: stable;
  }

  .document-article {
    max-width: 920px;
    margin: 0 auto;
    padding: 34px 42px 120px;
    color: var(--text);
    font-family: var(--font-sans);
  }

  .document-hero {
    padding: 8px 0 26px;
    margin-bottom: 28px;
    border-bottom: 1px solid var(--border);
  }

  .document-eyebrow {
    margin: 0 0 10px;
    color: var(--primary);
    font-size: 12px;
    font-weight: 800;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }

  .document-title {
    margin: 0;
    font-size: clamp(28px, 3vw, 42px);
    line-height: 1.18;
    letter-spacing: -0.03em;
  }

  .document-subtitle {
    margin: 14px 0 0;
    color: var(--text-soft);
    font-size: 15px;
    line-height: 1.8;
  }

  .doc-node {
    scroll-margin-top: 24px;
  }

  .doc-heading {
    position: relative;
    margin: 1.75em 0 0.58em;
    line-height: 1.32;
    letter-spacing: -0.015em;
    scroll-margin-top: 24px;
    border-radius: 8px;
    padding: 2px 8px 2px 0;
  }

  .doc-heading:first-child {
    margin-top: 0;
  }

  h1.doc-heading {
    font-size: 30px;
    padding-top: 8px;
    border-top: 3px solid var(--primary);
  }

  h2.doc-heading {
    font-size: 25px;
    color: #183a8f;
  }

  h3.doc-heading {
    font-size: 21px;
    color: #21304d;
  }

  h4.doc-heading {
    font-size: 18px;
    color: #2b3a55;
  }

  h5.doc-heading {
    font-size: 16px;
    color: #41506a;
  }

  h6.doc-heading {
    font-size: 14px;
    color: var(--text-soft);
    text-transform: none;
  }

  .doc-heading.is-active {
    background: linear-gradient(90deg, rgba(36, 87, 214, 0.12), rgba(36, 87, 214, 0.02));
    box-shadow: inset 3px 0 0 var(--primary);
  }

  .heading-anchor {
    margin-right: 8px;
    color: var(--primary);
    text-decoration: none;
    opacity: 0;
    font-weight: 500;
  }

  .doc-heading:hover .heading-anchor,
  .doc-heading.is-active .heading-anchor,
  .heading-anchor:focus-visible {
    opacity: 1;
  }

  .doc-paragraph {
    margin: 0 0 0.9em;
    color: #334155;
    font-size: 15.5px;
    line-height: 1.9;
  }

  .doc-node > .doc-node {
    margin-left: 0;
  }

  .reading-footer {
    margin-top: 56px;
    padding-top: 22px;
    border-top: 1px solid var(--border);
    color: var(--text-faint);
    font-size: 13px;
    line-height: 1.8;
  }

  @media (max-width: 720px) {
    .document-article {
      padding: 24px 20px 90px;
    }
  }
`;

export const appStyles = css`
  ${tokens}
  :host {
    display: block;
    height: 100dvh;
    min-height: 100vh;
    background:
      radial-gradient(circle at 8% -10%, rgba(36, 87, 214, 0.16), transparent 34rem),
      radial-gradient(circle at 100% 0%, rgba(15, 118, 110, 0.12), transparent 30rem),
      var(--bg);
    color: var(--text);
    font-family: var(--font-sans);
  }

  * {
    box-sizing: border-box;
  }

  .app-shell {
    display: flex;
    flex-direction: column;
    height: 100dvh;
    min-height: 0;
    padding: 16px 18px 18px;
    gap: 14px;
  }

  .app-header {
    flex: 0 0 auto;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    padding: 2px 4px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .brand-mark {
    display: grid;
    place-items: center;
    width: 42px;
    height: 42px;
    flex: 0 0 auto;
    border-radius: 14px;
    background: linear-gradient(135deg, var(--primary), #6d8df5);
    color: #fff;
    box-shadow: 0 10px 24px rgba(36, 87, 214, 0.28);
    font-size: 20px;
    font-weight: 900;
  }

  .brand-text {
    min-width: 0;
  }

  .app-title {
    margin: 0;
    font-size: clamp(18px, 2.2vw, 24px);
    line-height: 1.25;
    letter-spacing: -0.02em;
  }

  .app-subtitle {
    margin: 3px 0 0;
    color: var(--text-soft);
    font-size: 12.5px;
    line-height: 1.5;
  }

  .header-status {
    display: flex;
    align-items: center;
    gap: 8px;
    max-width: 46%;
    padding: 9px 13px;
    border: 1px solid var(--border);
    border-radius: 999px;
    background: rgba(255, 255, 255, 0.78);
    color: var(--text-soft);
    font-size: 12.5px;
    line-height: 1.4;
    backdrop-filter: blur(8px);
  }

  .status-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 50%;
    background: var(--accent);
    box-shadow: 0 0 0 4px rgba(15, 118, 110, 0.12);
  }

  .workspace {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(330px, 430px) minmax(0, 1fr);
    gap: 16px;
  }

  outline-panel,
  document-view {
    min-width: 0;
    min-height: 0;
  }

  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }

  @media (max-width: 980px) {
    .app-shell {
      padding: 10px;
      gap: 10px;
    }

    .header-status {
      display: none;
    }

    .workspace {
      grid-template-columns: 1fr;
      grid-template-rows: minmax(300px, 43%) minmax(0, 1fr);
      gap: 10px;
    }
  }
`;
