import { css } from "lit";

export const gridStyles = css`
  :host {
    display: block;
    height: 100%;
    min-height: 0;
  }

  .grid-shell {
    position: relative;
    --grid-border: #d7deea;
    --grid-border-strong: #b8c2d4;
    --grid-text: #1f2937;
    --grid-muted: #64748b;
    --accent: #2563eb;
    --accent-strong: #1d4ed8;
    --selection-bg: #dbeafe;
    --selection-bg-strong: #bfdbfe;
    display: grid;
    grid-template-columns: 184px minmax(0, 1fr);
    grid-template-rows: 46px minmax(0, 1fr);
    width: 100%;
    height: 100%;
    background: var(--grid-border);
    border: 1px solid var(--grid-border-strong);
    border-radius: 12px;
    overflow: hidden;
    box-shadow: 0 10px 30px -18px rgba(15, 23, 42, 0.45);
    outline: none;
    font-family: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    color: var(--grid-text);
  }

  .grid-shell:focus-visible {
    box-shadow:
      0 0 0 2px rgba(37, 99, 235, 0.55),
      0 10px 30px -18px rgba(15, 23, 42, 0.45);
  }

  .pane {
    position: relative;
    overflow: hidden;
    background: #ffffff;
  }

  .corner {
    grid-column: 1;
    grid-row: 1;
    z-index: 6;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    padding: 0 8px;
    background: linear-gradient(180deg, #f8fafc 0%, #e8edf5 100%);
    border-right: 1px solid var(--grid-border-strong);
    border-bottom: 1px solid var(--grid-border-strong);
    cursor: pointer;
    user-select: none;
  }

  .corner:hover {
    background: linear-gradient(180deg, #eef4ff 0%, #dbe7fe 100%);
  }

  .corner-title {
    font-size: 13px;
    font-weight: 700;
    color: #1e293b;
    letter-spacing: 0.02em;
  }

  .corner-sub {
    font-size: 10.5px;
    color: var(--grid-muted);
    font-variant-numeric: tabular-nums;
  }

  .header-pane {
    grid-column: 2;
    grid-row: 1;
    z-index: 4;
    border-bottom: 1px solid var(--grid-border-strong);
    box-shadow: 0 3px 8px -4px rgba(15, 23, 42, 0.25);
  }

  .row-pane {
    grid-column: 1;
    grid-row: 2;
    z-index: 4;
    border-right: 1px solid var(--grid-border-strong);
    box-shadow: 3px 0 8px -4px rgba(15, 23, 42, 0.25);
    background: #f8fafc;
  }

  .viewport {
    grid-column: 2;
    grid-row: 2;
    z-index: 1;
    overflow: auto;
    background: #ffffff;
    scrollbar-width: thin;
    scrollbar-color: #b6c0d2 transparent;
    overscroll-behavior: contain;
  }

  .viewport::-webkit-scrollbar {
    width: 12px;
    height: 12px;
  }

  .viewport::-webkit-scrollbar-track {
    background: transparent;
  }

  .viewport::-webkit-scrollbar-thumb {
    background: #b6c0d2;
    border-radius: 8px;
    border: 3px solid transparent;
    background-clip: content-box;
  }

  .viewport::-webkit-scrollbar-thumb:hover {
    background: #94a3b8;
    background-clip: content-box;
    border: 3px solid transparent;
  }

  .sizer,
  .track {
    position: relative;
  }

  .track {
    will-change: transform;
  }

  .cell {
    position: absolute;
    box-sizing: border-box;
    display: flex;
    align-items: center;
    padding: 0 10px;
    font-size: 12.5px;
    line-height: 1.2;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    user-select: none;
    cursor: cell;
    background: #ffffff;
    border-right: 1px solid var(--grid-border);
    border-bottom: 1px solid var(--grid-border);
  }

  .cell.text-right {
    justify-content: flex-end;
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .cell.text-center {
    justify-content: center;
    text-align: center;
  }

  .header-cell {
    height: 46px;
    padding: 0 8px;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1px;
    background: linear-gradient(180deg, #fbfcfe 0%, #edf1f7 100%);
    border-bottom: 1px solid var(--grid-border-strong);
    cursor: pointer;
  }

  .header-cell .col-title {
    font-size: 12.5px;
    font-weight: 700;
    color: #334155;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .header-cell .col-key {
    font-size: 10px;
    font-weight: 500;
    color: #94a3b8;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    max-width: 100%;
    overflow: hidden;
    text-overflow: ellipsis;
  }

  .row-header-cell {
    width: 184px;
    height: 34px;
    padding: 0 12px;
    background: #f8fafc;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 12px;
    font-weight: 600;
    color: #334155;
  }

  .body-cell {
    height: 34px;
    color: #1f2937;
  }

  .cell.in-selection {
    background: var(--selection-bg);
  }

  .row-header-cell.row-selected,
  .header-cell.col-selected {
    background: var(--selection-bg-strong);
  }

  .header-cell.col-selected .col-title {
    color: var(--accent-strong);
  }

  .cell.anchor,
  .cell.focus {
    box-shadow: inset 0 0 0 2px var(--accent);
    z-index: 3;
  }

  .cell.active {
    box-shadow: inset 0 0 0 2px rgba(37, 99, 235, 0.85);
  }

  .cell.anchor.active {
    box-shadow: inset 0 0 0 2px var(--accent-strong);
  }

  .drag-badge {
    position: absolute;
    top: 8px;
    right: 12px;
    z-index: 20;
    padding: 4px 10px;
    border-radius: 999px;
    background: rgba(29, 78, 216, 0.92);
    color: #fff;
    font-size: 11.5px;
    font-weight: 600;
    pointer-events: none;
    box-shadow: 0 6px 16px -6px rgba(29, 78, 216, 0.7);
    font-variant-numeric: tabular-nums;
  }
`;
