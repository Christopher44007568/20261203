import { INVALID, parseBound, type Selection } from './model.js';

/**
 * Serialize selections as `name=lo..hi` query params. An empty side means
 * "unset"; a literal "0" is preserved as a real bound.
 */
export function serializeSelections(
  selections: ReadonlyMap<string, Selection>,
  base?: URLSearchParams,
): string {
  const params = new URLSearchParams(base);
  for (const [name, sel] of selections) {
    if (sel.lo === null && sel.hi === null) {
      params.delete(name);
    } else {
      params.set(name, `${sel.lo ?? ''}..${sel.hi ?? ''}`);
    }
  }
  return params.toString();
}

/**
 * Parse one `lo..hi` param value into a Selection. Unparseable sides are
 * recovered to null (open-ended) instead of breaking the whole restore.
 */
export function parseSelectionParam(raw: string): Selection {
  const sep = raw.indexOf('..');
  const loRaw = sep === -1 ? raw : raw.slice(0, sep);
  const hiRaw = sep === -1 ? '' : raw.slice(sep + 2);
  const lo = parseBound(loRaw);
  const hi = parseBound(hiRaw);
  return {
    lo: lo === INVALID ? null : lo,
    hi: hi === INVALID ? null : hi,
  };
}

/** Read all `name=lo..hi` selections from a query string. */
export function parseSelectionsFromUrl(search: string): Map<string, Selection> {
  const out = new Map<string, Selection>();
  const params = new URLSearchParams(search);
  for (const [name, value] of params) {
    out.set(name, parseSelectionParam(value));
  }
  return out;
}
