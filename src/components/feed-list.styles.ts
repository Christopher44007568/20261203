import { css } from 'lit';

export const feedListStyles = css`
  :host {
    display: flex;
    flex-direction: column;
    height: 100%;
    min-height: 0;
    font-family:
      'PingFang SC', 'Microsoft YaHei', system-ui, -apple-system, sans-serif;
    color: #1f2933;
  }

  .toolbar {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    padding: 12px 16px;
    background: #ffffff;
    border-bottom: 1px solid #e4e7eb;
    z-index: 2;
  }

  button {
    border: 1px solid #cbd2d9;
    background: #f5f7fa;
    border-radius: 8px;
    padding: 6px 12px;
    font-size: 13px;
    cursor: pointer;
    transition: background 0.15s ease;
  }

  button:hover {
    background: #e4e7eb;
  }

  button.primary {
    background: #2563eb;
    border-color: #2563eb;
    color: #ffffff;
  }

  button.primary:hover {
    background: #1d4ed8;
  }

  button.danger {
    background: #dc2626;
    border-color: #dc2626;
    color: #ffffff;
  }

  .status {
    padding: 8px 16px;
    font-size: 12px;
    color: #52606d;
    background: #f0f4f8;
    border-bottom: 1px solid #e4e7eb;
    min-height: 18px;
  }

  .status .fallback {
    color: #b45309;
    font-weight: 600;
  }

  .viewport {
    position: relative;
    flex: 1;
    min-height: 0;
    overflow-y: auto;
    background: #f8fafc;
    scroll-behavior: auto;
    overflow-anchor: none;
  }

  .row {
    margin: 0;
  }

  .group-row {
    position: sticky;
    top: 0;
    padding: 10px 16px;
    font-size: 14px;
    font-weight: 700;
    color: #0f172a;
    background: rgba(226, 232, 240, 0.95);
    backdrop-filter: blur(4px);
    border-bottom: 1px solid #cbd5e1;
    z-index: 1;
  }

  .group-row .count {
    font-weight: 400;
    color: #64748b;
    margin-left: 8px;
  }

  .item-row {
    display: block;
    padding: 14px 16px;
    background: #ffffff;
    border-bottom: 1px solid #eef1f4;
    cursor: pointer;
  }

  .item-row:hover {
    background: #f8fafc;
  }

  .item-row .title {
    font-size: 14px;
    font-weight: 600;
  }

  .item-row .meta {
    margin-top: 4px;
    font-size: 12px;
    color: #7b8794;
  }

  .item-row .body {
    margin-top: 8px;
    font-size: 13px;
    line-height: 1.6;
    color: #3e4c59;
  }

  .item-row .actions {
    margin-top: 10px;
    display: flex;
    gap: 8px;
  }

  .level-dot {
    display: inline-block;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    margin-right: 6px;
    background: #2563eb;
  }

  .anchor-mark {
    outline: 2px solid #f59e0b;
    outline-offset: -2px;
  }

  .empty {
    padding: 40px 16px;
    text-align: center;
    color: #9aa5b1;
    font-size: 14px;
  }
`;
