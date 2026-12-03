import { css } from 'lit';

/** 跨组件复用的基础视觉语言：面板、按钮、徽章、状态点。 */
export const uiStyles = css`
  :host {
    --bg: #0f1420;
    --panel: #171e2e;
    --panel-2: #1d2638;
    --border: #2b3650;
    --border-strong: #3a4a6e;
    --text: #e8edf7;
    --text-dim: #9aa7c2;
    --text-faint: #6b7896;
    --accent: #5b8cff;
    --accent-strong: #3f6df0;
    --ok: #34d399;
    --warn: #fbbf24;
    --error: #f87171;
    --info: #38bdf8;
    --radius: 14px;
    --radius-sm: 9px;
    --shadow: 0 10px 30px rgba(0, 0, 0, 0.35);
    font-size: 14px;
    color: var(--text);
  }

  .panel {
    background: linear-gradient(180deg, var(--panel) 0%, #151c2c 100%);
    border: 1px solid var(--border);
    border-radius: var(--radius);
    box-shadow: var(--shadow);
    overflow: hidden;
  }

  .panel-head {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 14px 16px;
    border-bottom: 1px solid var(--border);
  }

  .panel-title {
    margin: 0;
    font-size: 15px;
    font-weight: 700;
    letter-spacing: 0.01em;
    display: flex;
    align-items: center;
    gap: 8px;
  }

  .panel-sub {
    margin: 2px 0 0;
    font-size: 12px;
    color: var(--text-dim);
  }

  .panel-body {
    padding: 14px 16px;
  }

  .spacer {
    flex: 1;
  }

  .btn {
    appearance: none;
    border: 1px solid var(--border-strong);
    background: var(--panel-2);
    color: var(--text);
    border-radius: var(--radius-sm);
    padding: 8px 14px;
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    transition: transform 0.08s ease, background 0.15s ease, border-color 0.15s ease, opacity 0.15s;
    font-family: inherit;
    white-space: nowrap;
  }

  .btn:hover:not(:disabled) {
    border-color: var(--accent);
    background: #243049;
  }

  .btn:active:not(:disabled) {
    transform: translateY(1px);
  }

  .btn:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-primary {
    background: linear-gradient(180deg, var(--accent) 0%, var(--accent-strong) 100%);
    border-color: transparent;
    color: #fff;
  }

  .btn-primary:hover:not(:disabled) {
    background: linear-gradient(180deg, #6f9bff 0%, #4a78f5 100%);
    border-color: transparent;
  }

  .btn-ghost {
    background: transparent;
    border-color: var(--border);
    color: var(--text-dim);
  }

  .btn-ghost:hover:not(:disabled) {
    color: var(--text);
    border-color: var(--border-strong);
    background: rgba(255, 255, 255, 0.04);
  }

  .btn-danger-ghost {
    background: transparent;
    border-color: rgba(248, 113, 113, 0.35);
    color: var(--error);
  }

  .btn-danger-ghost:hover:not(:disabled) {
    background: rgba(248, 113, 113, 0.12);
    border-color: var(--error);
  }

  .btn-small {
    padding: 5px 10px;
    font-size: 12px;
    border-radius: 7px;
  }

  .badge {
    display: inline-flex;
    align-items: center;
    gap: 5px;
    padding: 3px 9px;
    border-radius: 999px;
    font-size: 11px;
    font-weight: 700;
    letter-spacing: 0.02em;
    border: 1px solid transparent;
    white-space: nowrap;
  }

  .badge .dot {
    width: 7px;
    height: 7px;
    border-radius: 50%;
    background: currentColor;
  }

  .badge-ok { color: var(--ok); background: rgba(52, 211, 153, 0.12); border-color: rgba(52, 211, 153, 0.3); }
  .badge-warn { color: var(--warn); background: rgba(251, 191, 36, 0.12); border-color: rgba(251, 191, 36, 0.3); }
  .badge-error { color: var(--error); background: rgba(248, 113, 113, 0.12); border-color: rgba(248, 113, 113, 0.32); }
  .badge-info { color: var(--info); background: rgba(56, 189, 248, 0.12); border-color: rgba(56, 189, 248, 0.3); }
  .badge-muted { color: var(--text-dim); background: rgba(154, 167, 194, 0.1); border-color: var(--border); }

  .spin {
    width: 14px;
    height: 14px;
    border-radius: 50%;
    border: 2px solid rgba(255, 255, 255, 0.25);
    border-top-color: currentColor;
    animation: ui-spin 0.7s linear infinite;
    display: inline-block;
    flex: none;
  }

  .spin-lg {
    width: 26px;
    height: 26px;
    border-width: 3px;
  }

  @keyframes ui-spin {
    to { transform: rotate(360deg); }
  }

  .skeleton {
    border-radius: 8px;
    background: linear-gradient(90deg, #202a40 25%, #2a3652 50%, #202a40 75%);
    background-size: 200% 100%;
    animation: ui-shimmer 1.2s ease-in-out infinite;
  }

  @keyframes ui-shimmer {
    from { background-position: 200% 0; }
    to { background-position: -200% 0; }
  }

  .region-error {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 10px;
    text-align: center;
    padding: 28px 18px;
  }

  .region-error .error-icon {
    width: 42px;
    height: 42px;
    border-radius: 50%;
    display: grid;
    place-items: center;
    font-size: 22px;
    font-weight: 800;
    color: var(--error);
    background: rgba(248, 113, 113, 0.12);
    border: 1px solid rgba(248, 113, 113, 0.35);
  }

  .region-error p {
    margin: 0;
    color: var(--text-dim);
    font-size: 13px;
    max-width: 34em;
    word-break: break-word;
  }

  .empty-state {
    padding: 30px 18px;
    text-align: center;
    color: var(--text-faint);
    font-size: 13px;
    border: 1px dashed var(--border);
    border-radius: var(--radius-sm);
  }

  .mono {
    font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
    font-size: 11.5px;
  }

  .scroll-area {
    overflow-y: auto;
    scrollbar-width: thin;
    scrollbar-color: var(--border-strong) transparent;
  }

  .scroll-area::-webkit-scrollbar { width: 8px; }
  .scroll-area::-webkit-scrollbar-thumb { background: var(--border-strong); border-radius: 8px; }
`;
