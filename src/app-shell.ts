import { LitElement, css, html, type TemplateResult } from 'lit';
import './components/mode-switcher.js';
import './components/notice-stack.js';
import './components/task-board.js';
import './components/activity-panel.js';
import './components/operation-ledger.js';
import './components/call-log-panel.js';

/**
 * 应用根组件：只负责布局与组装。
 * 模式切换发生在 Store/Adapter 层，本组件与所有子组件实例
 * 在切换过程中保持挂载（无整页刷新），本地 UI 状态自然保留。
 */
export class AppShell extends LitElement {
  static styles = css`
    :host {
      display: block;
      min-height: 100vh;
    }
    .page {
      max-width: 1320px;
      margin: 0 auto;
      padding: 26px 22px 48px;
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .site-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 4px 2px 2px;
      flex-wrap: wrap;
    }
    .brand-mark {
      width: 46px;
      height: 46px;
      border-radius: 14px;
      display: grid;
      place-items: center;
      flex: none;
      background: linear-gradient(145deg, #2b4a9e, #1a2c63);
      border: 1px solid rgba(91, 140, 255, 0.5);
      box-shadow: 0 10px 24px rgba(63, 109, 240, 0.35);
    }
    h1 {
      margin: 0;
      font-size: 22px;
      font-weight: 800;
      letter-spacing: 0.01em;
    }
    .site-header p {
      margin: 4px 0 0;
      color: var(--text-dim, #9aa7c2);
      font-size: 13px;
    }
    .header-tags {
      margin-left: auto;
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }
    .tech-tag {
      font-size: 11.5px;
      font-weight: 700;
      padding: 5px 11px;
      border-radius: 999px;
      border: 1px solid var(--border, #2b3650);
      color: var(--text-dim, #9aa7c2);
      background: rgba(255, 255, 255, 0.03);
    }
    .layout-grid {
      display: grid;
      grid-template-columns: minmax(0, 1.5fr) minmax(360px, 1fr);
      gap: 16px;
      align-items: start;
    }
    .col-main,
    .col-side {
      display: flex;
      flex-direction: column;
      gap: 16px;
      min-width: 0;
    }
    .guide {
      background: linear-gradient(180deg, rgba(91, 140, 255, 0.08), rgba(23, 30, 46, 0.6));
      border: 1px solid var(--border, #2b3650);
      border-radius: var(--radius, 14px);
      padding: 16px 18px;
    }
    .guide h2 {
      margin: 0 0 10px;
      font-size: 14.5px;
      display: flex;
      align-items: center;
      gap: 8px;
    }
    .guide ol {
      margin: 0;
      padding-left: 20px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      color: var(--text-dim, #9aa7c2);
      font-size: 12.5px;
      line-height: 1.65;
    }
    .guide strong { color: var(--text, #e8edf7); }
    .guide code {
      font-family: ui-monospace, Menlo, Consolas, monospace;
      font-size: 11.5px;
      background: rgba(11, 15, 26, 0.7);
      border: 1px solid var(--border, #2b3650);
      padding: 1px 6px;
      border-radius: 6px;
      color: #b9ccff;
    }
    .site-footer {
      margin-top: 6px;
      padding: 14px 4px 0;
      border-top: 1px solid var(--border, #2b3650);
      color: var(--text-faint, #6b7896);
      font-size: 12px;
      line-height: 1.7;
      display: flex;
      gap: 18px;
      flex-wrap: wrap;
    }
    .site-footer span { max-width: 640px; }
    @media (max-width: 1020px) {
      .layout-grid { grid-template-columns: 1fr; }
      .header-tags { margin-left: 0; }
    }
  `;

  private renderGuide(): TemplateResult {
    return html`
      <aside class="guide" aria-label="推荐验证路径">
        <h2>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="#5b8cff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/></svg>
          推荐验证路径（对应需求）
        </h2>
        <ol>
          <li>默认 <strong>固定样例</strong> 立即渲染 5 条任务与活动流；切到 <strong>延迟响应</strong>，可看到骨架屏与可调延迟。</li>
          <li>在延迟模式下用表单新增任务（等待期间），立刻切到 <strong>失败响应</strong>：在途请求被中止，台账记为 <code>已取消</code>，乐观行回滚，右上角有明确通知。</li>
          <li>失败模式下再新增 / 勾选任务：两个数据区域显示错误面板与“重试”，写操作在台账记为 <code>失败</code>，调用日志逐条记录 <code>error</code>。</li>
          <li>切回 <strong>固定样例</strong>：页面不刷新，区域自动重载；仅 <code>失败/取消</code> 的操作按<strong>同一幂等键</strong>重试成功；此前 <code>已完成</code> 的操作在日志中不会再次出现提交。</li>
          <li>也可点台账“重试全部未完成”或区域内“重试”做定点恢复；拖动延迟滑块可放大在途窗口。</li>
        </ol>
      </aside>
    `;
  }

  render(): TemplateResult {
    return html`
      <notice-stack></notice-stack>
      <div class="page">
        <header class="site-header">
          <span class="brand-mark" aria-hidden="true">
            <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="#cdd9ff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M13 2 3 14h7l-1 8 10-12h-7l1-8Z"/>
            </svg>
          </span>
          <div>
            <h1>本地数据适配器切换实验台</h1>
            <p>Lit + TypeScript · 开发环境数据适配：固定样例 / 延迟响应 / 失败响应</p>
          </div>
          <div class="header-tags">
            <span class="tech-tag">Lit 3</span>
            <span class="tech-tag">TypeScript 严格模式</span>
            <span class="tech-tag">Vite</span>
            <span class="tech-tag">AbortController</span>
            <span class="tech-tag">幂等重试</span>
          </div>
        </header>

        <mode-switcher></mode-switcher>

        <main class="layout-grid">
          <div class="col-main">
            <task-board></task-board>
            <activity-panel></activity-panel>
          </div>
          <div class="col-side">
            <operation-ledger></operation-ledger>
            <call-log-panel></call-log-panel>
            ${this.renderGuide()}
          </div>
        </main>

        <footer class="site-footer">
          <span>
            状态一致性：单一 Store 驱动所有区域；模式切换只替换适配器代际并中止旧在途请求，
            不重载页面、不重建组件。写操作采用乐观更新 + 逆操作回滚 + 稳定幂等键。
          </span>
          <span>
            自检：<code style="font-family:ui-monospace,Menlo,monospace">npm run verify:logic</code>
            可在 Node 中验证切换取消、失败结算与“仅重试未完成操作”的不变量。
          </span>
        </footer>
      </div>
    `;
  }
}

customElements.define('app-shell', AppShell);
