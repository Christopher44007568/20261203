export type NodeType = 'object' | 'array' | 'string' | 'number' | 'boolean' | 'null';

export interface JNode {
  id: number;
  type: NodeType;
  /** key inside parent (array index as string), null for root */
  key: string | null;
  /** raw source text of the key (with quotes), if any */
  keyRaw: string | null;
  /** offset of the value in the source text (exclusive of key) */
  start: number;
  /** offset just past the value */
  end: number;
  parent: JNode | null;
  children: JNode[] | null;
  /** parsed primitive value (undefined for object/array) */
  value: unknown;
  /** raw source text of a primitive value */
  raw: string | null;
  /** per-node render version, bumped on edit so only its row re-renders */
  version: number;
}

export interface ParseResult {
  root: JNode;
  /** every node in document order (root first) */
  nodes: JNode[];
}

export class ParseError extends Error {
  constructor(message: string, public readonly offset: number) {
    super(`${message} (offset ${offset})`);
  }
}

let nextId = 1;

export function parseJson(text: string): ParseResult {
  const nodes: JNode[] = [];
  let pos = 0;

  const error: (msg: string, at?: number) => never = (msg, at = pos) => {
    throw new ParseError(msg, at);
  };

  const skipWs = () => {
    while (pos < text.length) {
      const c = text.charCodeAt(pos);
      if (c === 32 || c === 9 || c === 10 || c === 13) pos++;
      else break;
    }
  };

  const parseStringToken = (): { value: string; start: number; end: number } => {
    const start = pos;
    pos++; // opening quote
    let out = '';
    while (pos < text.length) {
      const c = text[pos];
      if (c === '"') {
        pos++;
        return { value: out, start, end: pos };
      }
      if (c === '\\') {
        const esc = text[pos + 1];
        switch (esc) {
          case '"': out += '"'; break;
          case '\\': out += '\\'; break;
          case '/': out += '/'; break;
          case 'b': out += '\b'; break;
          case 'f': out += '\f'; break;
          case 'n': out += '\n'; break;
          case 'r': out += '\r'; break;
          case 't': out += '\t'; break;
          case 'u': {
            const hex = text.slice(pos + 2, pos + 6);
            if (!/^[0-9a-fA-F]{4}$/.test(hex)) error('Invalid \\u escape');
            out += String.fromCharCode(parseInt(hex, 16));
            pos += 4;
            break;
          }
          default:
            error('Invalid escape sequence');
        }
        pos += 2;
        continue;
      }
      if (c < ' ') error('Control character in string');
      out += c;
      pos++;
    }
    error('Unterminated string', start);
  };

  const makeNode = (
    type: NodeType,
    key: string | null,
    keyRaw: string | null,
    start: number,
    parent: JNode | null,
  ): JNode => {
    const node: JNode = {
      id: nextId++,
      type,
      key,
      keyRaw,
      start,
      end: start,
      parent,
      children: type === 'object' || type === 'array' ? [] : null,
      value: undefined,
      raw: null,
      version: 0,
    };
    nodes.push(node);
    return node;
  };

  const parseValue = (key: string | null, keyRaw: string | null, parent: JNode | null): JNode => {
    skipWs();
    if (pos >= text.length) error('Unexpected end of input');
    const start = pos;
    const c = text[pos];

    if (c === '{') {
      const node = makeNode('object', key, keyRaw, start, parent);
      pos++;
      skipWs();
      if (text[pos] === '}') {
        pos++;
        node.end = pos;
        return node;
      }
      for (;;) {
        skipWs();
        if (text[pos] !== '"') error('Expected object key');
        const keyTok = parseStringToken();
        skipWs();
        if (text[pos] !== ':') error('Expected ":" after object key');
        pos++;
        const child = parseValue(keyTok.value, text.slice(keyTok.start, keyTok.end), node);
        node.children!.push(child);
        skipWs();
        if (text[pos] === ',') {
          pos++;
          continue;
        }
        if (text[pos] === '}') {
          pos++;
          node.end = pos;
          return node;
        }
        error('Expected "," or "}" in object');
      }
    }

    if (c === '[') {
      const node = makeNode('array', key, keyRaw, start, parent);
      pos++;
      skipWs();
      if (text[pos] === ']') {
        pos++;
        node.end = pos;
        return node;
      }
      let index = 0;
      for (;;) {
        const child = parseValue(String(index), null, node);
        node.children!.push(child);
        index++;
        skipWs();
        if (text[pos] === ',') {
          pos++;
          continue;
        }
        if (text[pos] === ']') {
          pos++;
          node.end = pos;
          return node;
        }
        error('Expected "," or "]" in array');
      }
    }

    if (c === '"') {
      const tok = parseStringToken();
      const node = makeNode('string', key, keyRaw, start, parent);
      node.end = pos;
      node.value = tok.value;
      node.raw = text.slice(tok.start, tok.end);
      return node;
    }

    if (c === '-' || (c >= '0' && c <= '9')) {
      const rest = text.slice(start);
      const m = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?/.exec(rest);
      if (!m) error('Invalid number');
      pos = start + m[0].length;
      const node = makeNode('number', key, keyRaw, start, parent);
      node.end = pos;
      node.raw = m[0];
      node.value = Number(m[0]);
      return node;
    }

    for (const lit of ['true', 'false', 'null'] as const) {
      if (text.startsWith(lit, pos)) {
        pos += lit.length;
        const node = makeNode(
          lit === 'null' ? 'null' : 'boolean',
          key,
          keyRaw,
          start,
          parent,
        );
        node.end = pos;
        node.raw = lit;
        node.value = lit === 'null' ? null : lit === 'true';
        return node;
      }
    }
    error('Unexpected token');
  };

  const root = parseValue(null, null, null);
  skipWs();
  if (pos < text.length) error('Unexpected trailing content');
  return { root, nodes };
}

/** JSONPath-ish location of a node, e.g. $.users[3].name */
export function nodePath(node: JNode): string {
  const parts: string[] = [];
  let cur: JNode | null = node;
  while (cur && cur.parent) {
    const key = cur.key!;
    if (cur.parent.type === 'array') {
      parts.push(`[${key}]`);
    } else if (/^[A-Za-z_$][A-Za-z0-9_$]*$/.test(key)) {
      parts.push(`.${key}`);
    } else {
      parts.push(`[${JSON.stringify(key)}]`);
    }
    cur = cur.parent;
  }
  return '$' + parts.reverse().join('');
}
