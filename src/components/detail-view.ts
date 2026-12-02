import { LitElement, html, nothing, css } from 'lit';
import { customElement, state } from 'lit/decorators.js';
import type { FeedItem } from '../anchor/types.js';
import { feedStore } from '../store/feed-store.js';

@customElement('detail-view')
export class DetailView extends LitElement {
  @state() private item: FeedItem | null = null;

  constructor() {
    super();
    const match = window.location.hash.match(/^#\/detail\/(.+)$/);
    const itemId = match?.[1] ?? null;
    this.item = itemId
      ? feedStore.getState().items.find((entry) => entry.id === itemId) ?? null
      : null;
  }

  private handleBack = () => {
    window.location.hash = '#/';
  };

  private handleDelete = () => {
    if (!this.item) return;
    void feedStore.deleteItem(this.item.id).then(() => {
      window.location.hash = '#/';
    });
  };

  render() {
    if (!this.item) {
      return html`
        <div class="detail">
          <p>目标条目不存在（可能已被删除），返回列表后将回退到最近分组。</p>
          <button @click=${this.handleBack}>返回列表</button>
        </div>
      `;
    }
    return html`
      <div class="detail">
        <nav>
          <button @click=${this.handleBack}>← 返回列表（恢复原锚点）</button>
        </nav>
        <h2>${this.item.title}</h2>
        <p class="meta">
          ${this.item.id} · 分组 ${this.item.groupId} · 高度档位
          ${this.item.heightLevel}
        </p>
        <p class="body">${this.item.body}</p>
        <p class="body">
          详情页与列表页通过 hash 路由切换，列表组件卸载后锚点快照保存在
          sessionStorage 中；返回时按快照恢复，找不到条目则回退到最近分组。
        </p>
        <button class="danger" @click=${this.handleDelete}>
          在详情页删除该条目后返回
        </button>
        ${nothing}
      </div>
    `;
  }

  static styles = css`
      :host {
        display: block;
        height: 100%;
        overflow-y: auto;
        background: #f8fafc;
        font-family:
          'PingFang SC', 'Microsoft YaHei', system-ui, -apple-system, sans-serif;
        color: #1f2933;
      }
      .detail {
        max-width: 720px;
        margin: 0 auto;
        padding: 24px 20px 60px;
      }
      nav {
        margin-bottom: 20px;
      }
      h2 {
        margin: 8px 0;
      }
      .meta {
        color: #7b8794;
        font-size: 13px;
      }
      .body {
        line-height: 1.8;
        font-size: 14px;
      }
      button {
        border: 1px solid #cbd2d9;
        background: #f5f7fa;
        border-radius: 8px;
        padding: 8px 14px;
        font-size: 13px;
        cursor: pointer;
      }
      button.danger {
        background: #dc2626;
        border-color: #dc2626;
        color: #fff;
      }
  `;
}
