export const styles = String.raw`
  :host {
    --ink: #17231d;
    --ink-soft: #4d5a53;
    --paper: #f4f0e7;
    --paper-deep: #e9e2d4;
    --panel: #fbf9f3;
    --line: #d9d2c4;
    --green: #225842;
    --green-bright: #4e9a74;
    --mint: #dceadf;
    --orange: #c76a43;
    --yellow: #e9c46a;
    --code: #101814;
    --code-line: #27352e;
    --code-text: #dce7df;
    display: block;
    min-height: 100vh;
    color: var(--ink);
    font-family: "Aptos", "Segoe UI", "Noto Sans SC", system-ui, sans-serif;
    background:
      radial-gradient(circle at 9% 2%, rgba(233, 196, 106, 0.2), transparent 29rem),
      radial-gradient(circle at 94% 18%, rgba(78, 154, 116, 0.13), transparent 32rem),
      linear-gradient(rgba(23, 35, 29, 0.026) 1px, transparent 1px),
      linear-gradient(90deg, rgba(23, 35, 29, 0.026) 1px, transparent 1px),
      var(--paper);
    background-size: auto, auto, 24px 24px, 24px 24px, auto;
  }

  * {
    box-sizing: border-box;
  }

  button,
  textarea {
    font: inherit;
  }

  button {
    color: inherit;
  }

  main {
    width: min(100%, 1440px);
    margin: 0 auto;
    padding: 0 42px 42px;
  }

  .masthead {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 82px;
    border-bottom: 1px solid rgba(23, 35, 29, 0.16);
  }

  .brand {
    display: inline-flex;
    align-items: center;
    gap: 12px;
    color: var(--ink);
    font-family: Georgia, "Noto Serif SC", serif;
    font-size: 19px;
    font-weight: 700;
    text-decoration: none;
    letter-spacing: -0.02em;
  }

  .brand-mark {
    position: relative;
    display: inline-grid;
    width: 30px;
    height: 30px;
    place-items: center;
    border-radius: 50%;
    background: var(--green);
    overflow: hidden;
  }

  .brand-mark span {
    position: absolute;
    width: 16px;
    height: 9px;
    border: 1.5px solid #f4f0e7;
    border-radius: 6px;
    transform: rotate(-12deg);
  }

  .brand-mark span:last-child {
    transform: rotate(28deg);
    opacity: 0.55;
  }

  .build-tag,
  .step,
  .eyebrow,
  .format-badge,
  .safe-badge,
  .notice-source {
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .build-tag {
    padding: 8px 12px;
    color: var(--ink-soft);
    font-size: 10px;
    border: 1px solid rgba(23, 35, 29, 0.2);
    border-radius: 999px;
    background: rgba(251, 249, 243, 0.55);
  }

  .hero {
    position: relative;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 370px;
    gap: 40px;
    align-items: end;
    padding: 70px 0 54px;
  }

  .hero::after {
    content: "";
    position: absolute;
    right: 3%;
    bottom: 36px;
    width: 218px;
    height: 218px;
    border: 1px solid rgba(23, 35, 29, 0.16);
    border-radius: 50%;
    box-shadow:
      inset 0 0 0 24px rgba(244, 240, 231, 0.38),
      inset 0 0 0 25px rgba(23, 35, 29, 0.08),
      inset 0 0 0 64px rgba(78, 154, 116, 0.08);
    pointer-events: none;
  }

  .eyebrow {
    display: flex;
    grid-column: 1;
    align-items: center;
    gap: 10px;
    margin-bottom: -16px;
    color: var(--green);
    font-size: 11px;
    font-weight: 700;
  }

  .eyebrow span {
    width: 22px;
    height: 1px;
    background: var(--green);
  }

  h1 {
    grid-column: 1;
    max-width: 850px;
    margin: 0;
    font-family: Georgia, "Noto Serif SC", serif;
    font-size: clamp(48px, 5.5vw, 82px);
    font-weight: 400;
    line-height: 0.98;
    letter-spacing: -0.055em;
  }

  h1 em {
    color: var(--green);
    font-weight: 400;
  }

  .lede {
    grid-column: 2;
    grid-row: 1 / span 2;
    align-self: end;
    max-width: 370px;
    margin: 0 0 24px;
    color: var(--ink-soft);
    font-size: 15px;
    line-height: 1.75;
  }

  .hero-actions {
    display: flex;
    grid-column: 1 / -1;
    align-items: center;
    gap: 18px;
    margin-top: 12px;
  }

  .button {
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 10px;
    min-height: 48px;
    padding: 0 19px;
    border: 0;
    border-radius: 10px;
    font-size: 13px;
    font-weight: 700;
    cursor: pointer;
    transition: transform 160ms ease, background 160ms ease, box-shadow 160ms ease;
  }

  .button:hover {
    transform: translateY(-2px);
  }

  .button:active {
    transform: translateY(0);
  }

  .button-primary {
    color: #fffdf7;
    background: var(--green);
    box-shadow: 0 8px 22px rgba(34, 88, 66, 0.22);
  }

  .button-primary:hover {
    background: #194a36;
    box-shadow: 0 10px 27px rgba(34, 88, 66, 0.28);
  }

  .button-icon,
  .button-icon svg {
    display: block;
    width: 18px;
    height: 18px;
  }

  .hero-hint {
    color: var(--ink-soft);
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 11px;
  }

  .status-strip {
    display: flex;
    align-items: center;
    gap: 36px;
    min-height: 76px;
    padding: 0 20px;
    border: 1px solid rgba(23, 35, 29, 0.18);
    border-radius: 14px;
    background: rgba(251, 249, 243, 0.68);
    backdrop-filter: blur(12px);
  }

  .status-item {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .status-item > span:last-child {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .status-item small {
    color: #7a857e;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 9px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .status-item strong {
    overflow: hidden;
    font-size: 12px;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .status-dot {
    width: 8px;
    height: 8px;
    flex: 0 0 auto;
    border-radius: 50%;
  }

  .status-dot.ok {
    background: var(--green-bright);
    box-shadow: 0 0 0 4px rgba(78, 154, 116, 0.13);
  }

  .status-dot.warn {
    background: var(--orange);
    box-shadow: 0 0 0 4px rgba(199, 106, 67, 0.13);
  }

  .text-button {
    margin-left: auto;
    padding: 9px 13px;
    border: 1px solid rgba(23, 35, 29, 0.22);
    border-radius: 8px;
    background: transparent;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 10px;
    cursor: pointer;
    transition: background 150ms ease, border-color 150ms ease;
  }

  .text-button:hover {
    border-color: var(--green);
    background: var(--mint);
  }

  .workspace {
    display: grid;
    grid-template-columns: minmax(330px, 0.87fr) minmax(0, 1.13fr);
    gap: 22px;
    margin-top: 22px;
  }

  .targets {
    display: grid;
    grid-template-rows: repeat(2, minmax(0, 1fr));
    gap: 22px;
    min-width: 0;
  }

  .panel {
    position: relative;
    min-width: 0;
    border: 1px solid var(--line);
    border-radius: 18px;
    background: var(--panel);
    box-shadow: 0 10px 28px rgba(42, 48, 43, 0.055);
    overflow: hidden;
  }

  .source-panel {
    display: flex;
    flex-direction: column;
    min-height: 696px;
    background:
      linear-gradient(145deg, rgba(255, 255, 255, 0.7), transparent 35%),
      var(--panel);
  }

  .panel-head {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    gap: 16px;
    padding: 20px 22px 16px;
  }

  .panel-head h2 {
    margin: 5px 0 0;
    font-family: Georgia, "Noto Serif SC", serif;
    font-size: 23px;
    font-weight: 400;
    letter-spacing: -0.025em;
  }

  .step {
    color: #7d877f;
    font-size: 9px;
    font-weight: 600;
  }

  .safe-badge,
  .format-badge {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 8px;
    border-radius: 999px;
    font-size: 8px;
    font-weight: 700;
  }

  .safe-badge {
    color: var(--green);
    background: var(--mint);
  }

  .safe-badge span {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--green-bright);
  }

  .format-badge {
    color: #6c746e;
    border: 1px solid var(--line);
    background: #f4f0e8;
  }

  .format-badge.dark {
    color: #9fc4ad;
    border-color: #385044;
    background: #18271f;
  }

  .source-preview {
    flex: 1;
    min-height: 330px;
    max-height: 398px;
    margin: 0 14px;
    padding: 20px 20px 18px;
    overflow: auto;
    border: 1px solid rgba(23, 35, 29, 0.12);
    border-radius: 12px;
    background:
      linear-gradient(90deg, rgba(34, 88, 66, 0.025) 1px, transparent 1px),
      #fffdf8;
    background-size: 22px 22px;
    scrollbar-width: thin;
    scrollbar-color: #c9c1b2 transparent;
  }

  .source-preview h2 {
    margin: 0 0 10px;
    font-family: Georgia, "Noto Serif SC", serif;
    font-size: 25px;
    font-weight: 400;
    line-height: 1.16;
    letter-spacing: -0.035em;
  }

  .source-preview p {
    margin: 0 0 12px;
    color: #46534c;
    font-size: 12px;
    line-height: 1.65;
  }

  .source-preview strong {
    color: var(--green);
  }

  .source-preview ul {
    margin: 0 0 14px;
    padding-left: 18px;
    color: #526058;
    font-size: 11px;
    line-height: 1.7;
  }

  .source-preview a {
    color: var(--green);
    text-decoration: underline;
    text-decoration-color: rgba(34, 88, 66, 0.3);
    text-underline-offset: 2px;
  }

  .source-preview table {
    width: 100%;
    margin: 15px 0;
    border-collapse: collapse;
    font-size: 10px;
  }

  .source-preview caption {
    padding-bottom: 7px;
    color: #7c857f;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    text-align: left;
    text-transform: uppercase;
    letter-spacing: 0.1em;
  }

  .source-preview th {
    padding: 7px 9px;
    color: #f8f4ea;
    background: var(--green);
    font-weight: 600;
    text-align: left;
  }

  .source-preview td {
    padding: 7px 9px;
    border-bottom: 1px solid #e4ded2;
    color: #4f5b54;
  }

  .source-preview tr:nth-child(even) td {
    background: #f7f3eb;
  }

  .source-preview figure {
    margin: 15px 0 4px;
  }

  .source-preview img {
    display: block;
    width: 100%;
    max-height: 150px;
    border-radius: 8px;
    object-fit: cover;
  }

  .source-preview figcaption {
    margin-top: 7px;
    color: #8a918c;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    line-height: 1.45;
  }

  .source-stats {
    display: flex;
    flex-wrap: wrap;
    gap: 7px;
    padding: 14px 22px 9px;
  }

  .source-stats span {
    padding: 5px 8px;
    color: #4d5b53;
    border: 1px solid #dcd5c8;
    border-radius: 6px;
    background: #f5f1e9;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
  }

  .threat-row {
    display: flex;
    flex-wrap: wrap;
    gap: 5px;
    min-height: 20px;
    padding: 0 22px 8px;
  }

  .threat-row code {
    padding: 3px 6px;
    color: #a14f31;
    border-radius: 4px;
    background: #f6e4dc;
    font-size: 8px;
  }

  .source-note {
    margin: 0;
    padding: 0 22px 18px;
    color: #7e8781;
    font-size: 10px;
    line-height: 1.6;
  }

  .source-note code {
    color: #a14f31;
    font-size: 9px;
  }

  .editor-panel {
    display: flex;
    flex-direction: column;
  }

  .rich-panel {
    background:
      radial-gradient(circle at 98% 4%, rgba(233, 196, 106, 0.15), transparent 15rem),
      var(--panel);
  }

  .editor-canvas {
    flex: 1;
    width: calc(100% - 28px);
    min-height: 235px;
    margin: 0 14px;
    border-radius: 12px;
  }

  .rich-canvas {
    padding: 16px 18px;
    overflow: auto;
    outline: none;
    border: 1px solid rgba(23, 35, 29, 0.13);
    background: #fffdf8;
    font-size: 12px;
    line-height: 1.64;
    transition: border-color 160ms ease, box-shadow 160ms ease;
  }

  .rich-canvas:focus {
    border-color: var(--green-bright);
    box-shadow: 0 0 0 3px rgba(78, 154, 116, 0.12);
  }

  .rich-canvas:empty::before {
    content: "点击这里，然后按 Ctrl/⌘ + V 粘贴安全富文本…";
    color: #a3aba5;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 9px;
  }

  .rich-canvas h2 {
    margin: 0 0 8px;
    font-family: Georgia, "Noto Serif SC", serif;
    font-size: 23px;
    font-weight: 400;
    line-height: 1.14;
    letter-spacing: -0.03em;
  }

  .rich-canvas p {
    margin: 0 0 10px;
    color: #48544d;
  }

  .rich-canvas strong {
    color: var(--green);
  }

  .rich-canvas ul {
    margin: 0 0 12px;
    padding-left: 18px;
  }

  .rich-canvas table {
    width: 100%;
    margin: 13px 0;
    border-collapse: collapse;
    font-size: 9px;
  }

  .rich-canvas caption {
    padding-bottom: 6px;
    color: #858e87;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    text-align: left;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  .rich-canvas th {
    padding: 6px 8px;
    color: #fffdf8;
    background: var(--green);
    text-align: left;
  }

  .rich-canvas td {
    padding: 6px 8px;
    border-bottom: 1px solid #e1dacd;
  }

  .rich-canvas figure {
    display: grid;
    grid-template-columns: 110px 1fr;
    gap: 10px;
    align-items: center;
    margin: 12px 0 4px;
  }

  .rich-canvas img {
    width: 110px;
    height: 64px;
    border-radius: 7px;
    object-fit: cover;
  }

  .rich-canvas figcaption {
    color: #7c857f;
    font-size: 9px;
    line-height: 1.45;
  }

  .code-panel {
    color: var(--code-text);
    border-color: #26362d;
    background: var(--code);
    box-shadow: 0 12px 34px rgba(16, 24, 20, 0.16);
  }

  .code-panel .panel-head h2 {
    color: #f1f4f1;
  }

  .code-panel .step {
    color: #718279;
  }

  .code-canvas {
    resize: none;
    padding: 15px 17px;
    color: var(--code-text);
    border: 1px solid var(--code-line);
    outline: none;
    background:
      linear-gradient(90deg, rgba(255, 255, 255, 0.025) 1px, transparent 1px),
      #0d1511;
    background-size: 40px 100%;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 10px;
    line-height: 1.65;
    tab-size: 2;
    transition: border-color 160ms ease, box-shadow 160ms ease;
  }

  .code-canvas::placeholder {
    color: #5e7166;
  }

  .code-canvas:focus {
    border-color: #4c8063;
    box-shadow: 0 0 0 3px rgba(78, 154, 116, 0.1);
  }

  .editor-foot {
    display: flex;
    align-items: center;
    justify-content: space-between;
    min-height: 48px;
    padding: 7px 16px 10px 22px;
    color: #838c86;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    text-transform: uppercase;
    letter-spacing: 0.06em;
  }

  .editor-foot > div {
    display: flex;
    gap: 5px;
  }

  .editor-foot.dark {
    color: #687a70;
  }

  .mini-button {
    padding: 6px 9px;
    color: #5e6b63;
    border: 1px solid #d9d2c5;
    border-radius: 6px;
    background: transparent;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    cursor: pointer;
    transition: color 140ms ease, border-color 140ms ease, background 140ms ease;
  }

  .mini-button:hover {
    color: var(--green);
    border-color: var(--green-bright);
    background: var(--mint);
  }

  .mini-button.ghost {
    border-color: transparent;
  }

  .mini-button.dark {
    color: #a9bbb1;
    border-color: #33483c;
  }

  .mini-button.dark:hover {
    color: #dceade;
    border-color: #5e8f73;
    background: #1c2c24;
  }

  .mini-button.dark.ghost {
    border-color: transparent;
  }

  .notice {
    display: grid;
    grid-template-columns: auto 1fr auto;
    gap: 13px;
    align-items: center;
    margin-top: 22px;
    padding: 15px 18px;
    border: 1px solid var(--line);
    border-radius: 12px;
    background: rgba(251, 249, 243, 0.76);
    transition: background 180ms ease, border-color 180ms ease;
  }

  .notice.success {
    border-color: #bfd7c7;
    background: #edf5ef;
  }

  .notice.warning {
    border-color: #e5c6b7;
    background: #fbefe9;
  }

  .notice-mark {
    display: grid;
    width: 30px;
    height: 30px;
    place-items: center;
    color: var(--green);
    border-radius: 50%;
    background: #e2ece5;
  }

  .notice.warning .notice-mark {
    color: var(--orange);
    background: #f5dfd5;
  }

  .notice-mark svg {
    width: 18px;
    height: 18px;
  }

  .notice strong {
    display: block;
    margin-bottom: 2px;
    font-size: 11px;
  }

  .notice p {
    margin: 0;
    color: var(--ink-soft);
    font-size: 10px;
    line-height: 1.5;
  }

  .notice-source {
    color: #8a928d;
    font-size: 8px;
  }

  footer {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 20px;
    padding: 28px 2px 0;
    color: #7b857e;
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 8px;
    text-transform: uppercase;
    letter-spacing: 0.08em;
  }

  footer p {
    margin: 0;
  }

  .toast {
    position: fixed;
    right: 28px;
    bottom: 24px;
    z-index: 20;
    max-width: 360px;
    padding: 11px 14px;
    color: #f9f5eb;
    border: 1px solid rgba(255, 255, 255, 0.12);
    border-radius: 9px;
    background: #17231d;
    box-shadow: 0 14px 36px rgba(16, 24, 20, 0.22);
    font-family: "IBM Plex Mono", "SFMono-Regular", Consolas, monospace;
    font-size: 9px;
    line-height: 1.45;
    opacity: 0;
    pointer-events: none;
    transform: translateY(8px);
    transition: opacity 180ms ease, transform 180ms ease;
  }

  .toast.is-visible {
    opacity: 1;
    transform: translateY(0);
  }

  button:focus-visible,
  a:focus-visible {
    outline: 2px solid var(--orange);
    outline-offset: 3px;
  }

  @media (max-width: 1020px) {
    main {
      padding-inline: 24px;
    }

    .hero {
      grid-template-columns: 1fr 300px;
      padding-top: 54px;
    }

    .workspace {
      grid-template-columns: 1fr;
    }

    .source-panel {
      min-height: 0;
    }

    .source-preview {
      max-height: 320px;
    }
  }

  @media (max-width: 720px) {
    main {
      padding-inline: 14px;
    }

    .masthead {
      min-height: 66px;
    }

    .build-tag {
      display: none;
    }

    .hero {
      display: flex;
      flex-direction: column;
      align-items: stretch;
      gap: 22px;
      padding: 42px 2px 36px;
    }

    .hero::after {
      width: 130px;
      height: 130px;
      right: 8px;
      top: 22px;
      bottom: auto;
    }

    h1 {
      position: relative;
      z-index: 1;
      font-size: clamp(43px, 13vw, 62px);
    }

    .lede {
      max-width: none;
      margin: 0;
      font-size: 13px;
    }

    .hero-actions {
      flex-direction: column;
      align-items: flex-start;
      gap: 10px;
      margin-top: 2px;
    }

    .status-strip {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 14px;
      padding: 14px;
    }

    .status-item:last-of-type {
      grid-column: span 2;
    }

    .text-button {
      grid-column: span 2;
      justify-self: start;
      margin-left: 0;
    }

    .workspace,
    .targets {
      gap: 14px;
      margin-top: 14px;
    }

    .targets {
      grid-template-rows: auto;
    }

    .panel-head {
      padding: 17px 17px 13px;
    }

    .source-preview {
      margin-inline: 10px;
    }

    .source-stats,
    .threat-row {
      padding-inline: 17px;
    }

    .source-note {
      padding-inline: 17px;
    }

    .editor-canvas {
      width: calc(100% - 20px);
      margin-inline: 10px;
    }

    .notice {
      grid-template-columns: auto 1fr;
    }

    .notice-source {
      display: none;
    }

    footer {
      align-items: flex-start;
      flex-direction: column;
      gap: 6px;
    }

    .toast {
      right: 14px;
      bottom: 14px;
      left: 14px;
      max-width: none;
    }
  }

  @media (prefers-reduced-motion: reduce) {
    *,
    *::before,
    *::after {
      scroll-behavior: auto !important;
      transition-duration: 0.01ms !important;
      animation-duration: 0.01ms !important;
    }
  }
`;
