import { LitElement, css, html, nothing } from "lit";
import { classMap } from "lit/directives/class-map.js";
import { customElement, property } from "lit/decorators.js";
import type { ListItem } from "./types.js";

export interface RowActionDetail {
  id: string;
}

/**
 * A single selectable list row. The parent listbox owns the roving tabindex:
 * exactly one row in the whole list has tabindex 0 at any time.
 */
@customElement("list-row")
export class ListRow extends LitElement {
  static override styles = css`
    :host {
      display: block;
    }
    .row {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: center;
      gap: 0.75rem;
      padding: 0.55rem 0.75rem;
      border-radius: 8px;
      cursor: default;
      outline: none;
      border: 1px solid transparent;
    }
    .row.active {
      border-color: var(--focus-color, #2563eb);
      box-shadow: inset 0 0 0 1px var(--focus-color, #2563eb);
    }
    .row.selected {
      background: #eff6ff;
    }
    .check {
      display: grid;
      place-items: center;
      width: 1.1rem;
      height: 1.1rem;
      border: 1px solid #94a3b8;
      border-radius: 5px;
      font-size: 0.85rem;
      color: #fff;
      background: #fff;
    }
    .row.selected .check {
      background: var(--focus-color, #2563eb);
      border-color: var(--focus-color, #2563eb);
    }
    .meta {
      min-width: 0;
    }
    .label {
      font-weight: 600;
    }
    .category {
      font-size: 0.78rem;
      opacity: 0.7;
    }
    .delete {
      border: 1px solid #cbd5e1;
      background: #fff;
      border-radius: 6px;
      padding: 0.25rem 0.55rem;
      font-size: 0.8rem;
      cursor: pointer;
    }
    .delete:hover {
      background: #fef2f2;
      border-color: #fca5a5;
    }
    .delete:focus-visible {
      outline: 2px solid var(--focus-color, #2563eb);
      outline-offset: 1px;
    }
  `;

  @property({ attribute: false }) item: ListItem | null = null;
  @property({ type: Boolean }) selected = false;
  @property({ type: Boolean }) active = false;

  override render() {
    if (this.item === null) return nothing;
    const classes = {
      row: true,
      selected: this.selected,
      active: this.active,
    };
    return html`
      <div
        class=${classMap(classes)}
        part="row"
        role="option"
        aria-selected=${this.selected ? "true" : "false"}
        tabindex=${this.active ? "0" : "-1"}
        data-id=${this.item.id}
        @click=${this.#onRowClick}
        @focus=${this.#onFocus}
        @keydown=${this.#onKeydown}
      >
        <span class="check" aria-hidden="true">
          ${this.selected ? "✓" : ""}
        </span>
        <span class="meta">
          <span class="label">${this.item.label}</span><br />
          <span class="category">${this.item.category}</span>
        </span>
        <button
          class="delete"
          type="button"
          tabindex="-1"
          aria-label=${`Delete ${this.item.label}`}
          @click=${this.#onDelete}
        >
          Delete
        </button>
      </div>
    `;
  }

  #onRowClick = () => {
    this.dispatchEvent(
      new CustomEvent<RowActionDetail>("row-activate", {
        detail: { id: this.item!.id },
        bubbles: true,
        composed: true,
      }),
    );
  };

  #onFocus = () => {
    this.dispatchEvent(
      new CustomEvent<RowActionDetail>("row-focus", {
        detail: { id: this.item!.id },
        bubbles: true,
        composed: true,
      }),
    );
  };

  #onDelete = (event: Event) => {
    event.stopPropagation();
    this.dispatchEvent(
      new CustomEvent<RowActionDetail>("row-delete", {
        detail: { id: this.item!.id },
        bubbles: true,
        composed: true,
      }),
    );
  };

  #onKeydown = (event: KeyboardEvent) => {
    if (event.target !== event.currentTarget) return;
    if (event.key === " " || event.key === "Enter") {
      event.preventDefault();
      this.#onRowClick();
    }
  };
}

declare global {
  interface HTMLElementTagNameMap {
    "list-row": ListRow;
  }
}
