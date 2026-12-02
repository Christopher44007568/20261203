import { LitElement, html, nothing, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import './components/feed-list.js';
import './components/detail-view.js';

type Route = { name: 'list' } | { name: 'detail'; itemId: string };

function parseHash(): Route {
  const match = window.location.hash.match(/^#\/detail\/(.+)$/);
  if (match) return { name: 'detail', itemId: match[1] };
  return { name: 'list' };
}

@customElement('app-root')
export class AppRoot extends LitElement {
  @state() private route: Route = parseHash();

  connectedCallback(): void {
    super.connectedCallback();
    window.addEventListener('hashchange', this.handleHashChange);
  }

  disconnectedCallback(): void {
    window.removeEventListener('hashchange', this.handleHashChange);
    super.disconnectedCallback();
  }

  private readonly handleHashChange = () => {
    this.route = parseHash();
  };

  render() {
    return html`
      <header class="app-header">
        <h1>Lit 长列表滚动锚点演示</h1>
        <span class="route">
          当前视图：${this.route.name === 'list' ? '列表页' : `详情页 ${this.route.itemId}`}
        </span>
      </header>
      <main class="app-main">
        ${this.route.name === 'list'
          ? html`<feed-list></feed-list>`
          : html`<detail-view></detail-view>`}
      </main>
      ${nothing}
    `;
  }

  static styles = css`
      :host {
        display: flex;
        flex-direction: column;
        height: 100vh;
      }
      .app-header {
        display: flex;
        align-items: baseline;
        gap: 16px;
        padding: 12px 20px;
        background: #0f172a;
        color: #f8fafc;
      }
      .app-header h1 {
        margin: 0;
        font-size: 16px;
      }
      .route {
        font-size: 12px;
        color: #94a3b8;
      }
      .app-main {
        flex: 1;
        min-height: 0;
      }
  `;
}
