import { css } from "lit";

export const appStyles = css`
  :host {
    display: block;
    height: 100%;
  }

  .app {
    height: 100%;
    display: flex;
    flex-direction: column;
    gap: 12px;
    padding: 14px 16px 16px;
    background:
      radial-gradient(1200px 500px at 85% -10%, rgba(37, 99, 235, 0.1), transparent 60%),
      #eef1f7;
    font-family: "Inter", "PingFang SC", "Microsoft YaHei", system-ui, sans-serif;
    color: #1f2937;
  }

  .topbar {
    display: flex;
    align-items: center;
    gap: 14px;
    flex-wrap: wrap;
    background: rgba(255, 255, 255, 0.86);
    backdrop-filter: blur(8px);
    border: 1px solid #dde3ee;
    border-radius: 14px;
    padding: 10px 14px;
    box-shadow: 0 8px 24px -18px rgba(15, 23, 42, 0.5);
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    min-width: 0;
  }

  .brand-mark {
    width: 38px;
    height: 38px;
    flex: none;
    border-radius: 10px;
    background: linear-gradient(135deg, #2563eb, #0ea5e9);
    display: grid;
    place-items: center;
    box-shadow: 0 8px 18px -8px rgba(37, 99, 235, 0.8);
  }

  .brand-text {
    display: flex;
    flex-direction: column;
    gap: 1px;
    min-width: 0;
  }

  .brand-title {
    font-size: 15.5px;
    font-weight: 800;
    letter-spacing: 0.01em;
    white-space: nowrap;
  }

  .brand-sub {
    font-size: 11.5px;
    color: #64748b;
    white-space: nowrap;
  }

  .toolbar-group {
    display: flex;
    align-items: center;
    gap: 8px;
    flex-wrap: wrap;
  }

  .toolbar-spacer {
    flex: 1;
  }

  label.field {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    font-size: 12px;
    color: #475569;
    font-weight: 600;
  }

  select,
  input[type="number"],
  input[type="text"] {
    height: 32px;
    border: 1px solid #cbd5e1;
    border-radius: 8px;
    background: #fff;
    padding: 0 10px;
    font-size: 12.5px;
    color: #1e293b;
    outline: none;
    font-family: inherit;
  }

  select:focus,
  input:focus {
    border-color: #2563eb;
    box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
  }

  input.jump-input {
    width: 74px;
    font-variant-numeric: tabular-nums;
  }

  .jump-sep {
    color: #94a3b8;
    font-weight: 700;
  }

  button.btn {
    height: 32px;
    padding: 0 14px;
    border-radius: 8px;
    border: 1px solid #cbd5e1;
    background: #fff;
    color: #1e293b;
    font-size: 12.5px;
    font-weight: 700;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 6px;
    transition: background 0.15s ease, border-color 0.15s ease, transform 0.05s ease;
    font-family: inherit;
    white-space: nowrap;
  }

  button.btn:hover:not(:disabled) {
    border-color: #94a3b8;
    background: #f8fafc;
  }

  button.btn:active:not(:disabled) {
    transform: translateY(1px);
  }

  button.btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  button.btn.primary {
    background: linear-gradient(180deg, #3b82f6, #2563eb);
    border-color: #1d4ed8;
    color: #fff;
    box-shadow: 0 6px 14px -8px rgba(37, 99, 235, 0.9);
  }

  button.btn.primary:hover:not(:disabled) {
    background: linear-gradient(180deg, #2563eb, #1d4ed8);
  }

  button.btn.ghost.active {
    background: #e0eaff;
    border-color: #93b4f8;
    color: #1d4ed8;
  }

  .statusbar {
    display: flex;
    align-items: center;
    gap: 12px;
    flex-wrap: wrap;
    padding: 0 4px;
    font-size: 12px;
    color: #475569;
    min-height: 22px;
  }

  .status-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 3px 10px;
    border-radius: 999px;
    background: #fff;
    border: 1px solid #dde3ee;
    font-variant-numeric: tabular-nums;
  }

  .status-pill b {
    color: #1d4ed8;
  }

  .status-msg {
    font-weight: 600;
  }

  .status-msg.ok {
    color: #047857;
  }

  .status-msg.err {
    color: #b91c1c;
  }

  .status-hint {
    color: #94a3b8;
  }

  .workspace {
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: minmax(0, 1fr) 340px;
    gap: 12px;
  }

  .workspace.panel-closed {
    grid-template-columns: minmax(0, 1fr);
  }

  .grid-host {
    min-width: 0;
    min-height: 0;
  }

  .detail-panel {
    min-height: 0;
    overflow-y: auto;
    background: rgba(255, 255, 255, 0.92);
    border: 1px solid #dde3ee;
    border-radius: 14px;
    padding: 14px;
    display: flex;
    flex-direction: column;
    gap: 12px;
    box-shadow: 0 8px 24px -18px rgba(15, 23, 42, 0.5);
    scrollbar-width: thin;
  }

  .panel-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .panel-title {
    font-size: 14px;
    font-weight: 800;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .panel-section {
    border: 1px solid #e2e8f0;
    border-radius: 10px;
    padding: 10px 12px;
    background: #fbfdff;
    display: flex;
    flex-direction: column;
    gap: 8px;
  }

  .section-title {
    font-size: 11px;
    font-weight: 800;
    letter-spacing: 0.08em;
    color: #94a3b8;
    text-transform: uppercase;
  }

  .coord-hero {
    display: flex;
    align-items: baseline;
    gap: 8px;
    flex-wrap: wrap;
  }

  .coord-main {
    font-size: 22px;
    font-weight: 800;
    color: #1d4ed8;
    font-variant-numeric: tabular-nums;
    letter-spacing: 0.01em;
  }

  .coord-addr {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    color: #64748b;
    background: #f1f5f9;
    border-radius: 6px;
    padding: 2px 7px;
  }

  .cell-value {
    font-size: 17px;
    font-weight: 700;
    color: #0f172a;
    word-break: break-all;
    font-variant-numeric: tabular-nums;
  }

  .cell-value.mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 14px;
  }

  dl.kv {
    margin: 0;
    display: grid;
    grid-template-columns: 76px minmax(0, 1fr);
    row-gap: 6px;
    column-gap: 8px;
    font-size: 12.5px;
  }

  dl.kv dt {
    color: #94a3b8;
    font-weight: 600;
  }

  dl.kv dd {
    margin: 0;
    color: #334155;
    font-weight: 600;
    overflow-wrap: anywhere;
  }

  .tsv-preview {
    tab-size: 4;
    margin: 0;
    max-height: 168px;
    overflow: auto;
    background: #0f172a;
    color: #d7e3f4;
    border-radius: 8px;
    padding: 10px 12px;
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
    line-height: 1.55;
    white-space: pre;
    scrollbar-width: thin;
  }

  .empty-hint {
    font-size: 12.5px;
    color: #94a3b8;
    line-height: 1.7;
    margin: 0;
  }

  .check-report {
    border-radius: 10px;
    padding: 10px 12px;
    font-size: 12.5px;
    font-weight: 700;
    border: 1px solid;
    line-height: 1.6;
  }

  .check-report.pass {
    background: #ecfdf5;
    border-color: #a7f3d0;
    color: #047857;
  }

  .check-report.fail {
    background: #fef2f2;
    border-color: #fecaca;
    color: #b91c1c;
  }

  .check-failures {
    margin: 6px 0 0;
    padding-left: 18px;
    font-weight: 500;
    font-size: 11.5px;
    max-height: 120px;
    overflow: auto;
  }

  .spinner {
    width: 13px;
    height: 13px;
    border: 2px solid rgba(255, 255, 255, 0.45);
    border-top-color: #fff;
    border-radius: 50%;
    animation: spin 0.7s linear infinite;
  }

  @keyframes spin {
    to {
      transform: rotate(360deg);
    }
  }

  @media (max-width: 1100px) {
    .workspace,
    .workspace.panel-closed {
      grid-template-columns: minmax(0, 1fr);
    }
    .detail-panel {
      display: none;
    }
    .detail-panel.open-mobile {
      display: flex;
      position: fixed;
      right: 12px;
      top: 96px;
      bottom: 12px;
      width: min(360px, calc(100vw - 24px));
      z-index: 50;
    }
  }
`;
