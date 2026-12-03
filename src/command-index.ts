import {
  SCOPES,
  type CommandAvailability,
  type CommandEntry,
  type CommandPreview,
  type DocumentEntry,
  type MatchedOn,
  type PaletteContext,
  type PaletteDocument,
  type PaletteEntry,
  type RecentRecord,
  type ScopeFilter,
  type SearchHit,
  type SearchSnapshot,
} from './model';

export interface CommandIndexOptions {
  commands?: readonly CommandEntry[];
  documents?: readonly PaletteDocument[];
  recentRecords?: readonly RecentRecord[];
}

export interface SearchOptions {
  scope?: ScopeFilter;
  recentRecords?: readonly RecentRecord[];
  revealHidden?: boolean;
}

export interface ParsedScopedQuery {
  text: string;
  scope?: ScopeFilter;
  matchedToken?: string;
}

interface FieldMatch {
  score: number;
  matchedOn: MatchedOn;
}

const ALL_SCOPE_ALIASES = ['all', 'every', '全部', '所有'];
const RECENT_BOOST = 24;

export function normalizeSearchText(value: string): string {
  return value
    .normalize('NFKC')
    .toLocaleLowerCase('zh-CN')
    .replace(/\s+/g, ' ')
    .trim();
}

export function parseScopedQuery(rawQuery: string): ParsedScopedQuery {
  const raw = rawQuery.trimStart();
  const prefix = /^(?:scope:|@|#)([^\s:]+)(?::|\s+|$)\s*/i.exec(raw);
  if (!prefix) {
    return { text: raw.trim() };
  }

  const token = normalizeSearchText(prefix[1]);
  const scope = scopeFromAlias(token);
  if (!scope) {
    return { text: raw.trim() };
  }

  return {
    text: raw.slice(prefix[0].length).trim(),
    scope,
    matchedToken: prefix[1],
  };
}

export function scopeFromAlias(value: string): ScopeFilter | undefined {
  const token = normalizeSearchText(value);
  if (ALL_SCOPE_ALIASES.includes(token)) {
    return 'all';
  }
  return SCOPES.find(
    (scope) =>
      scope.id === token || scope.aliases.some((alias) => normalizeSearchText(alias) === token),
  )?.id;
}

export function documentToEntry(document: PaletteDocument): DocumentEntry {
  return {
    kind: 'document',
    id: `document:${document.id}`,
    documentId: document.id,
    title: document.title,
    subtitle: document.subtitle,
    aliases: document.aliases ?? [],
    keywords: [
      ...(document.keywords ?? []),
      ...(document.body ? tokenizeDocumentBody(document.body) : []),
    ],
    scope: 'documents',
    preview: {
      summary: `打开「${document.title}」`,
      effects: [
        `将编辑器切换到「${document.title}」`,
        '更新本地最近记录',
        '保留当前视图模式',
      ],
      reversible: '可随时切换回原文档',
    },
  };
}

function tokenizeDocumentBody(body: string): string[] {
  return body
    .replace(/[#>*`_[\]()]/g, ' ')
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .slice(0, 30);
}

export class CommandIndex {
  #commands: readonly CommandEntry[];
  #documents: readonly PaletteDocument[];
  #recentRecords: readonly RecentRecord[];
  #revision = 0;

  constructor(options: CommandIndexOptions = {}) {
    this.#commands = options.commands ?? [];
    this.#documents = options.documents ?? [];
    this.#recentRecords = options.recentRecords ?? [];
  }

  get revision(): number {
    return this.#revision;
  }

  setCommands(commands: readonly CommandEntry[]): void {
    this.#commands = commands;
    this.#revision += 1;
  }

  setDocuments(documents: readonly PaletteDocument[]): void {
    this.#documents = documents;
    this.#revision += 1;
  }

  setRecentRecords(records: readonly RecentRecord[]): void {
    this.#recentRecords = records;
    this.#revision += 1;
  }

  entries(): PaletteEntry[] {
    return [
      ...this.#commands,
      ...this.#documents.map(documentToEntry),
    ];
  }

  search(
    rawQuery: string,
    context: PaletteContext,
    options: SearchOptions = {},
  ): SearchSnapshot {
    const parsed = parseScopedQuery(rawQuery);
    const scope = parsed.scope ?? options.scope ?? 'all';
    const normalizedQuery = normalizeSearchText(parsed.text);
    const tokens = normalizedQuery ? normalizedQuery.split(' ') : [];
    const recentRecords = options.recentRecords ?? this.#recentRecords;
    const recentByItem = latestRecents(recentRecords);
    const hits: SearchHit[] = [];
    let unavailableCount = 0;
    let hiddenCount = 0;

    for (const entry of this.entries()) {
      if (scope !== 'all' && entry.scope !== scope) {
        continue;
      }

      const availability = resolveAvailability(entry, context);
      if (!availability.available) {
        unavailableCount += 1;
        if (entry.hiddenWhenUnavailable && !options.revealHidden) {
          hiddenCount += 1;
          continue;
        }
      }

      const fieldMatch = scoreEntry(entry, normalizedQuery, tokens);
      if (!fieldMatch) {
        continue;
      }

      const recentAt = recentByItem.get(entry.id);
      const score =
        fieldMatch.score + (recentAt === undefined ? 0 : RECENT_BOOST) +
        (availability.available ? 3 : 0);
      const recentMatch = !normalizedQuery && recentAt !== undefined;

      hits.push({
        entry,
        preview: resolvePreview(entry, context),
        availability,
        score,
        matchedOn: recentMatch ? 'recent' : fieldMatch.matchedOn,
        recentAt,
        wasHidden: false,
      });
    }

    hits.sort((left, right) => {
      if (right.score !== left.score) return right.score - left.score;
      if (left.recentAt !== undefined && right.recentAt !== undefined) {
        if (right.recentAt !== left.recentAt) return right.recentAt - left.recentAt;
      }
      return left.entry.title.localeCompare(right.entry.title, 'zh-CN');
    });

    this.#revision += 1;
    return {
      query: parsed.text,
      rawQuery,
      scope,
      hits,
      unavailableCount,
      hiddenCount,
      revision: this.#revision,
    };
  }
}

function resolveAvailability(
  entry: PaletteEntry,
  context: PaletteContext,
): CommandAvailability {
  if (!entry.availability) {
    return { available: true };
  }
  const result = entry.availability(context);
  if (!result.available && !result.reason) {
    return { ...result, reason: '当前上下文中不可用' };
  }
  return result;
}

function resolvePreview(entry: PaletteEntry, context: PaletteContext): CommandPreview {
  return typeof entry.preview === 'function' ? entry.preview(context) : entry.preview;
}

function latestRecents(records: readonly RecentRecord[]): Map<string, number> {
  const latest = new Map<string, number>();
  for (const record of records) {
    const previous = latest.get(record.itemId);
    if (previous === undefined || record.at > previous) {
      latest.set(record.itemId, record.at);
    }
  }
  return latest;
}

function scoreEntry(
  entry: PaletteEntry,
  normalizedQuery: string,
  tokens: string[],
): FieldMatch | undefined {
  if (!normalizedQuery) {
    return { score: 0, matchedOn: 'title' };
  }

  let total = 0;
  let strongest: FieldMatch | undefined;
  for (const token of tokens) {
    const match = scoreToken(entry, token, normalizedQuery);
    if (!match) return undefined;
    total += match.score;
    if (!strongest || match.score > strongest.score) {
      strongest = match;
    }
  }
  return { score: total, matchedOn: strongest?.matchedOn ?? 'title' };
}

function scoreToken(
  entry: PaletteEntry,
  token: string,
  normalizedQuery: string,
): FieldMatch | undefined {
  const title = normalizeSearchText(entry.title);
  const aliases = entry.aliases.map(normalizeSearchText);
  const keywords = entry.keywords.map(normalizeSearchText);
  const subtitle = normalizeSearchText(entry.subtitle);

  if (title === normalizedQuery || title === token) {
    return { score: 1000, matchedOn: 'title' };
  }
  const exactAlias = aliases.findIndex((alias) => alias === token);
  if (exactAlias >= 0) {
    return { score: 850, matchedOn: 'alias' };
  }
  if (title.startsWith(token)) {
    return { score: 620, matchedOn: 'title' };
  }
  const prefixAlias = aliases.findIndex((alias) => alias.startsWith(token));
  if (prefixAlias >= 0) {
    return { score: 540, matchedOn: 'alias' };
  }
  if (title.includes(token)) {
    return { score: 420, matchedOn: 'title' };
  }
  const containsAlias = aliases.findIndex((alias) => alias.includes(token));
  if (containsAlias >= 0) {
    return { score: 360, matchedOn: 'alias' };
  }
  if (keywords.some((keyword) => keyword.includes(token))) {
    return { score: 230, matchedOn: 'keyword' };
  }
  if (subtitle.includes(token)) {
    return { score: 150, matchedOn: 'subtitle' };
  }

  const fuzzyTitle = fuzzyScore(title, token);
  const fuzzyAlias = Math.max(...aliases.map((alias) => fuzzyScore(alias, token)));
  const fuzzyKeyword = Math.max(0, ...keywords.map((keyword) => fuzzyScore(keyword, token)));
  if (fuzzyTitle > 0) {
    return { score: fuzzyTitle, matchedOn: 'title' };
  }
  if (fuzzyAlias > 0) {
    return { score: fuzzyAlias, matchedOn: 'alias' };
  }
  if (fuzzyKeyword > 0) {
    return { score: fuzzyKeyword, matchedOn: 'keyword' };
  }
  return undefined;
}

function fuzzyScore(value: string, token: string): number {
  if (!value || !token) return 0;
  let valueIndex = 0;
  let gaps = 0;
  for (const character of token) {
    const found = value.indexOf(character, valueIndex);
    if (found < 0) return 0;
    gaps += found - valueIndex;
    valueIndex = found + 1;
  }
  return Math.max(40, 110 - gaps * 4);
}
