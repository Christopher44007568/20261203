export const TAB_BAR_STYLES = /* css */ `
  :host {
    display: block;
    --tb-bg: #1e1f24;
    --tb-tab-bg: transparent;
    --tb-tab-active-bg: #2d2f36;
    --tb-tab-hover-bg: #282a31;
    --tb-fg: #b8bcc8;
    --tb-fg-active: #ffffff;
    --tb-accent: #4f8cff;
    --tb-danger: #e5534b;
    --tb-border: #14151a;
    --tb-tab-height: 34px;
    --tb-tab-min-width: 72px;
    --tb-tab-max-width: 200px;
    font: 13px/1.4 system-ui, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
    color: var(--tb-fg);
    user-select: none;
  }
  .bar {
    display: flex;
    align-items: stretch;
    background: var(--tb-bg);
    border-bottom: 1px solid var(--tb-border);
    height: var(--tb-tab-height);
    position: relative;
  }
  .scroll-btn {
    flex: 0 0 auto;
    width: 24px;
    border: 0;
    background: var(--tb-bg);
    color: var(--tb-fg);
    cursor: pointer;
    display: none;
    align-items: center;
    justify-content: center;
    padding: 0;
  }
  .scroll-btn:hover { background: var(--tb-tab-hover-bg); }
  .scroll-btn.visible { display: inline-flex; }
  .strip {
    flex: 1 1 auto;
    display: flex;
    align-items: stretch;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    position: relative;
  }
  .strip::-webkit-scrollbar { display: none; }
  .tab {
    flex: 0 1 auto;
    min-width: var(--tb-tab-min-width);
    max-width: var(--tb-tab-max-width);
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 0 8px 0 12px;
    background: var(--tb-tab-bg);
    color: var(--tb-fg);
    border: 0;
    border-right: 1px solid var(--tb-border);
    cursor: pointer;
    position: relative;
    outline: none;
    white-space: nowrap;
    box-sizing: border-box;
  }
  .tab:hover { background: var(--tb-tab-hover-bg); }
  .tab.active {
    background: var(--tb-tab-active-bg);
    color: var(--tb-fg-active);
    box-shadow: inset 0 2px 0 var(--tb-accent);
  }
  .tab:focus-visible { box-shadow: inset 0 0 0 2px var(--tb-accent); }
  .tab.pinned {
    min-width: 0;
    padding: 0 10px;
    flex: 0 0 auto;
  }
  .tab.dragging {
    opacity: 0.85;
    z-index: 5;
    background: var(--tb-tab-active-bg);
    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.45);
    cursor: grabbing;
  }
  .tab .title {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
    flex: 1 1 auto;
    text-align: left;
  }
  .tab.pinned .title { display: none; }
  .pin-icon { flex: 0 0 auto; font-size: 11px; opacity: 0.8; }
  .dirty-dot {
    flex: 0 0 auto;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--tb-accent);
  }
  .close-btn {
    flex: 0 0 auto;
    width: 18px;
    height: 18px;
    border: 0;
    border-radius: 4px;
    background: transparent;
    color: inherit;
    cursor: pointer;
    font-size: 13px;
    line-height: 1;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    padding: 0;
  }
  .close-btn:hover { background: rgba(255, 255, 255, 0.15); }
  .tab.dirty .close-btn { display: none; }
  .tab.dirty:hover .close-btn { display: inline-flex; }
  .tab.dirty:hover .dirty-dot { display: none; }
  .drop-indicator {
    position: absolute;
    top: 4px;
    bottom: 4px;
    width: 2px;
    background: var(--tb-accent);
    pointer-events: none;
    display: none;
    z-index: 6;
  }
  .undo-toast {
    position: absolute;
    right: 8px;
    bottom: -34px;
    z-index: 20;
    background: #32343c;
    color: var(--tb-fg-active);
    border: 1px solid var(--tb-border);
    border-radius: 6px;
    padding: 6px 10px;
    display: none;
    align-items: center;
    gap: 8px;
    box-shadow: 0 4px 14px rgba(0, 0, 0, 0.4);
  }
  .undo-toast.visible { display: inline-flex; }
  .undo-toast button {
    border: 0;
    border-radius: 4px;
    background: var(--tb-accent);
    color: #fff;
    padding: 2px 10px;
    cursor: pointer;
  }
`;
