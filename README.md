# List focus keeper (Lit + TypeScript)

A filterable, asynchronously refreshing list that keeps keyboard focus,
selection and scroll position stable. When the focused row disappears
(filtered out or deleted), focus moves to the closest still-accessible
neighbor, and a polite live region announces the final result exactly once.

## Acceptance scenarios

- Three consecutive refreshes leave focus on the same valid row, with the
  same selection and the same `scrollTop`.
- Deleting the focused row (single or batch delete) moves focus to the
  successor row, falling back to the predecessor when the row was last.
- Each operation produces one final screen-reader announcement; partial
  messages queued in the same tick are coalesced.

## How it works

- `src/list/list-logic.ts` — pure, framework-free functions:
  - `resolveActiveId` keeps the previous id when it survives, otherwise picks
    the nearest neighbor from the previous rendered order (successor first,
    then predecessor, then the first visible row).
  - `getVisible` applies the filter and reports visible selections.
  - `reconcileSelection` drops selections whose rows no longer exist.
  - `explainMissing` distinguishes "filtered out" from "removed".
- `src/list/focus-keeper-list.ts` — the listbox component. Every async
  refresh captures `scrollTop`, the previous visible order and the active id
  before awaiting; a monotonic request id discards stale responses. On commit
  it resolves the new active id, restores scroll and re-applies DOM focus only
  when the listbox already owned it (so the filter input is never hijacked).
- `src/list/list-row.ts` — a `role="option"` row with roving tabindex
  (`tabindex=0` on the single active row, `-1` elsewhere). Space/Enter toggles
  selection through `aria-selected`; arrows/Home/End move the active row.
- `src/list/announcer.ts` — a microtask-coalesced writer for one
  `aria-live="polite"` region, so a burst of changes yields one announcement.
- `src/list/data-source.ts` — in-memory async source with configurable latency
  and optional id removal, used by the demo and tests to simulate server
  deletions.

## Commands

```bash
npm install
npm run dev        # Vite dev server
npm test           # Vitest + happy-dom, 20 tests
npm run build      # tsc --noEmit plus production build
npm run typecheck  # strict TypeScript only
```

## Test layout

- `test/list-logic.test.ts` — neighbor resolution, filtering, selection
  reconciliation, including empty lists and missing positional history.
- `test/focus-keeper-list.test.ts` — component behavior: the three-refresh
  preservation scenario, successor/predecessor focus after single and batch
  deletion, exactly-one live-region write, filter focus moves, keyboard
  navigation and stale-response protection.
