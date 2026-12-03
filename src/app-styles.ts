import { css } from 'lit';

export const appStyles = css`
  :host {
    --paper: #f2eee7;
    --paper-soft: #f7f3ec;
    --card: #fbf8f1;
    --ink: #202d29;
    --muted: #69736d;
    --line: #bcb5aa;
    --line-soft: #d8d1c6;
    --accent: #b34b2c;
    --accent-dark: #95381f;
    display: block;
    height: 100vh;
    min-height: 720px;
    overflow: hidden;
    background: var(--paper);
    color: var(--ink);
    font-family: 'Helvetica Neue', Arial, Helvetica, sans-serif;
  }

  .page {
    display: grid;
    grid-template-rows: auto auto auto minmax(0, 1fr) auto;
    gap: 0;
    box-sizing: border-box;
    width: 100%;
    max-width: 1440px;
    height: 100%;
    margin: 0 auto;
    padding: 20px 36px 14px;
  }

  .masthead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 24px;
    min-height: 38px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 12px;
  }

  .brand-mark {
    display: grid;
    width: 30px;
    height: 34px;
    place-items: center;
    background: #24322d;
    color: #f2eee7;
    font-family: 'Courier New', monospace;
    font-size: 13px;
    font-weight: 700;
    letter-spacing: 0.03em;
  }

  .brand-copy {
    display: grid;
    gap: 2px;
  }

  .brand-title {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 18px;
    font-weight: 700;
    letter-spacing: 0.02em;
    line-height: 1;
  }

  .brand-subtitle {
    color: #5b655f;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.22em;
  }

  .status-line {
    display: flex;
    align-items: center;
    gap: 18px;
    color: #5d6761;
    font-family: 'Courier New', monospace;
    font-size: 9px;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .live-dot {
    display: inline-flex;
    align-items: center;
    gap: 7px;
  }

  .live-dot::before {
    width: 6px;
    height: 6px;
    content: '';
    border-radius: 50%;
    background: #4d8a70;
    box-shadow: 0 0 0 3px rgb(77 138 112 / 16%);
  }

  .divider {
    width: 1px;
    height: 14px;
    background: var(--line);
  }

  .hero {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 32px;
    min-height: 120px;
    padding: 17px 0 21px;
  }

  .hero-copy {
    max-width: 760px;
  }

  .eyebrow {
    display: flex;
    align-items: center;
    gap: 9px;
    color: var(--accent);
    font-family: 'Courier New', monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.13em;
    text-transform: uppercase;
  }

  .eyebrow::before {
    width: 17px;
    height: 1px;
    content: '';
    background: currentColor;
  }

  h1 {
    margin: 2px 0 5px -5px;
    font-family: Georgia, 'Times New Roman', serif;
    font-size: clamp(54px, 5.2vw, 75px);
    font-weight: 400;
    letter-spacing: -0.055em;
    line-height: 0.9;
  }

  h1 em {
    color: var(--accent);
    font-weight: 400;
  }

  .hero-note {
    margin: 10px 0 0;
    color: #53605a;
    font-family: 'Songti SC', 'Noto Serif SC', serif;
    font-size: 12px;
    letter-spacing: 0.01em;
    line-height: 1.6;
  }

  .hero-count {
    display: flex;
    align-items: flex-end;
    gap: 12px;
    padding-bottom: 4px;
  }

  .hero-count-number {
    min-width: 96px;
    border-right: 1px solid var(--line);
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 72px;
    letter-spacing: -0.07em;
    line-height: 0.8;
    text-align: right;
  }

  .hero-count-copy {
    display: grid;
    gap: 5px;
    padding-bottom: 3px;
    font-family: 'Courier New', monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.09em;
    line-height: 1.45;
    text-transform: uppercase;
  }

  .controls {
    display: flex;
    align-items: stretch;
    justify-content: space-between;
    min-height: 44px;
    border: 1px solid var(--line);
    background: rgb(249 245 238 / 72%);
  }

  .control-group {
    display: flex;
    align-items: center;
    padding: 5px 10px;
    border-right: 1px solid var(--line-soft);
  }

  .control-label {
    margin: 0 9px 0 4px;
    color: #626b66;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.13em;
  }

  .segments {
    display: flex;
    gap: 2px;
  }

  .segment {
    min-width: 28px;
    height: 28px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--ink);
    font-family: 'Courier New', monospace;
    font-size: 11px;
    font-weight: 700;
    cursor: pointer;
  }

  .segment[aria-pressed='true'] {
    background: #25322d;
    color: #f7f3ec;
  }

  .tool {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 30px;
    margin-left: 9px;
    padding: 0 12px;
    border: 1px solid #b9b2a7;
    background: #fbf8f1;
    color: #3b4842;
    font-family: 'Songti SC', 'Noto Serif SC', serif;
    font-size: 11px;
    cursor: pointer;
  }

  .tool:hover {
    border-color: #7e857d;
  }

  .tool:focus-visible,
  .segment:focus-visible,
  .reset-button:focus-visible {
    outline: 2px solid var(--accent);
    outline-offset: 2px;
  }

  .tool-accent {
    border-color: var(--accent);
    background: var(--accent);
    color: #fff8ef;
  }

  .tool-accent:hover {
    border-color: var(--accent-dark);
    background: var(--accent-dark);
  }

  .tool-icon {
    display: inline-grid;
    width: 15px;
    height: 15px;
    place-items: center;
    border: 1px solid currentColor;
    border-radius: 50%;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    line-height: 1;
  }

  .tool-plain .tool-icon {
    border: 0;
    border-radius: 0;
    font-size: 12px;
  }

  .control-status {
    display: flex;
    align-items: center;
    gap: 7px;
    padding: 0 15px;
    color: #4b7560;
    font-family: 'Courier New', monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .control-status::before {
    width: 6px;
    height: 6px;
    content: '';
    border-radius: 50%;
    background: currentColor;
  }

  .toast {
    position: fixed;
    z-index: 20;
    bottom: 44px;
    left: 50%;
    transform: translateX(-50%);
    padding: 8px 13px;
    background: #24312c;
    color: #f7f3ec;
    font-family: 'Songti SC', 'Noto Serif SC', serif;
    font-size: 11px;
    box-shadow: 0 8px 28px rgb(30 42 37 / 22%);
    animation: toast-in 180ms ease both;
    pointer-events: none;
  }

  @keyframes toast-in {
    from {
      opacity: 0;
      transform: translate(-50%, 5px);
    }
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 294px;
    gap: 16px;
    min-height: 0;
    padding: 16px 0 12px;
  }

  .canvas-panel,
  .probe-panel {
    display: flex;
    min-height: 0;
    flex-direction: column;
    border: 1px solid var(--line);
    background: rgb(250 247 240 / 54%);
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    min-height: 37px;
    padding: 0 12px;
    border-bottom: 1px solid var(--line-soft);
    font-family: 'Courier New', monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.13em;
    text-transform: uppercase;
  }

  .panel-head-left {
    display: flex;
    align-items: center;
    gap: 12px;
    min-width: 0;
  }

  .panel-title {
    color: #53605a;
  }

  .anchor-chip {
    display: inline-flex;
    max-width: 230px;
    align-items: center;
    gap: 6px;
    min-width: 0;
    color: #737a75;
    white-space: nowrap;
  }

  .anchor-chip strong {
    overflow: hidden;
    color: #394641;
    font-weight: 400;
    text-overflow: ellipsis;
  }

  .panel-head-right {
    display: flex;
    flex: none;
    align-items: center;
    gap: 8px;
    color: #69736d;
  }

  .dom-count {
    font-weight: 400;
    letter-spacing: 0.05em;
  }

  .intersection-label {
    padding: 3px 5px;
    border: 1px solid #cdc6bb;
    color: #4e5a54;
    font-size: 7px;
    letter-spacing: 0.12em;
  }

  .canvas-viewport {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow: auto;
    overscroll-behavior: contain;
    scrollbar-color: #918d84 #e5dfd5;
    scrollbar-width: thin;
  }

  .masonry-layer {
    position: relative;
    min-height: 100%;
  }

  note-card {
    position: absolute;
  }

  .canvas-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    min-height: 25px;
    padding: 0 12px;
    border-top: 1px solid var(--line-soft);
    color: #606a64;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .canvas-foot strong {
    color: #35413c;
    font-weight: 400;
  }

  .batch-label {
    color: #878c87;
    font-size: 7px;
  }

  .probe-panel {
    overflow: hidden;
  }

  .probe-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 37px;
    padding: 0 13px;
    border-bottom: 1px solid var(--line-soft);
    color: #4f5a55;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.13em;
  }

  .live-pill {
    padding: 3px 6px;
    border: 1px solid #b9b2a7;
    color: #3e4c46;
    font-size: 7px;
    letter-spacing: 0.1em;
  }

  .probe-title {
    margin: 13px 13px 10px;
    font-family: 'Songti SC', 'Noto Serif SC', serif;
    font-size: 25px;
    font-weight: 500;
    letter-spacing: -0.03em;
    line-height: 1;
  }

  .probe-metrics {
    display: grid;
    grid-template-columns: 1fr 1fr;
    margin: 0 13px;
    border: 1px solid var(--line-soft);
  }

  .metric {
    padding: 9px 10px 10px;
    border-right: 1px solid var(--line-soft);
  }

  .metric:last-child {
    border-right: 0;
  }

  .metric-label {
    display: block;
    margin-bottom: 4px;
    color: #69736d;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    font-weight: 700;
    letter-spacing: 0.12em;
  }

  .metric-value {
    font-family: Georgia, 'Times New Roman', serif;
    font-size: 22px;
    line-height: 1;
  }

  .metric-value small {
    color: #747d77;
    font-family: 'Courier New', monospace;
    font-size: 8px;
  }

  .content-stat {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    margin: 12px 13px 11px;
    padding: 11px 0 9px;
    border-top: 1px solid var(--line-soft);
    border-bottom: 1px solid var(--line-soft);
  }

  .content-stat-label {
    color: #505d57;
    font-family: 'Courier New', monospace;
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .content-stat-value {
    font-family: 'Courier New', monospace;
    font-size: 21px;
    font-weight: 400;
    letter-spacing: -0.03em;
    line-height: 0.9;
  }

  .content-stat-value small {
    color: #767d79;
    font-size: 9px;
    letter-spacing: 0.08em;
  }

  .column-stat-head {
    display: flex;
    justify-content: space-between;
    margin: 0 13px 5px;
    color: #737b76;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    font-weight: 700;
    letter-spacing: 0.11em;
  }

  .columns-stat-list {
    display: grid;
    gap: 4px;
    margin: 0 13px;
  }

  .column-stat {
    position: relative;
    padding: 5px 8px 6px;
    border: 1px solid var(--line-soft);
    background: #fbf8f1;
    overflow: hidden;
  }

  .column-stat::before {
    position: absolute;
    bottom: 0;
    left: 0;
    width: var(--bar);
    height: 2px;
    content: '';
    background: var(--column-color);
    transition: width 240ms ease;
  }

  .column-stat-top {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }

  .column-name {
    color: #4f5b55;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    font-weight: 700;
    letter-spacing: 0.09em;
  }

  .column-height {
    font-family: 'Courier New', monospace;
    font-size: 15px;
    letter-spacing: -0.02em;
  }

  .column-detail {
    display: flex;
    justify-content: space-between;
    margin-top: 2px;
    color: #818781;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    letter-spacing: 0.055em;
  }

  .anchor-stat {
    margin: 10px 13px 0;
    padding: 9px 10px;
    border: 1px solid #bdb6aa;
    background: #fbf8f1;
  }

  .anchor-stat-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-bottom: 5px;
    color: #68726c;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    font-weight: 700;
    letter-spacing: 0.12em;
  }

  .anchor-marker {
    width: 9px;
    height: 9px;
    border: 1px solid var(--accent);
    background: var(--accent);
    transform: rotate(45deg);
  }

  .anchor-id {
    overflow: hidden;
    margin-bottom: 6px;
    color: #293630;
    font-family: 'Courier New', monospace;
    font-size: 11px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .anchor-values {
    display: flex;
    justify-content: space-between;
    gap: 8px;
    color: #77807a;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    letter-spacing: 0.06em;
  }

  .anchor-values b {
    color: #47534d;
    font-weight: 400;
  }

  .checksum {
    margin: 8px 13px 0;
    padding: 8px 10px;
    border: 1px dashed #cbc4b9;
    color: #6c756f;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    letter-spacing: 0.06em;
  }

  .checksum-label {
    display: flex;
    justify-content: space-between;
    margin-bottom: 3px;
    color: #495650;
    font-weight: 700;
    letter-spacing: 0.1em;
  }

  .checksum-value {
    overflow: hidden;
    color: #3e4b45;
    font-size: 9px;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .probe-spacer {
    flex: 1;
    min-height: 6px;
  }

  .probe-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 31px;
    padding: 0 13px;
    border-top: 1px solid var(--line-soft);
    color: #68716c;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .probe-foot strong {
    color: #35413c;
    font-weight: 400;
  }

  .reset-button {
    position: absolute;
    top: 8px;
    right: 8px;
    z-index: 4;
    padding: 5px 7px;
    border: 1px solid #c9c2b7;
    background: rgb(242 238 231 / 90%);
    color: #4c5852;
    font-family: 'Courier New', monospace;
    font-size: 7px;
    letter-spacing: 0.08em;
    cursor: pointer;
  }

  .bottom-line {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18px;
    min-height: 17px;
    color: #6b736e;
    font-family: 'Courier New', monospace;
    font-size: 8px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .bottom-line span:first-child,
  .bottom-line span:last-child {
    flex: 1;
  }

  .bottom-line span:nth-child(2) {
    color: #495550;
    text-align: center;
  }

  .bottom-line span:last-child {
    text-align: right;
  }

  @media (max-width: 1100px) {
    .page {
      padding-right: 22px;
      padding-left: 22px;
    }

    .workspace {
      grid-template-columns: minmax(0, 1fr) 260px;
    }

    .tool {
      padding: 0 8px;
      font-size: 10px;
    }
  }

  @media (max-width: 820px) {
    :host {
      height: auto;
      min-height: 100vh;
      overflow: visible;
    }

    .page {
      display: flex;
      min-height: 100vh;
      flex-direction: column;
    }

    .workspace {
      grid-template-columns: 1fr;
    }

    .canvas-panel {
      height: 560px;
    }

    .probe-panel {
      height: auto;
    }

    .hero-count {
      display: none;
    }

    .control-status,
    .tool-plain {
      display: none;
    }

    .controls {
      flex-wrap: wrap;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    .toast {
      animation: none;
    }

    .column-stat::before {
      transition: none;
    }
  }
`;
