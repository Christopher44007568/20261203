import type { TableData } from './types';

export function tableFromElement(table: HTMLTableElement): TableData | undefined {
  const rows = Array.from(table.querySelectorAll('tr')).map((row) =>
    Array.from(row.querySelectorAll(':scope > th, :scope > td')).map((cell) =>
      normalizeCell(cell.textContent ?? ''),
    ),
  );

  if (rows.length === 0) {
    return undefined;
  }

  const hasHeader =
    table.querySelector('thead') !== null ||
    table.querySelector('tr:first-child > th') !== null;
  const headers = hasHeader ? rows[0] : [];
  const bodyRows = hasHeader ? rows.slice(1) : rows;
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);

  return {
    caption: normalizeCell(table.querySelector('caption')?.textContent ?? '') || undefined,
    headers: padRow(headers, width),
    rows: bodyRows.map((row) => padRow(row, width)),
    hasHeader,
  };
}

export function parseTextTable(text: string): TableData | undefined {
  const lines = text
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return undefined;
  }

  if (lines.every((line) => line.includes('|'))) {
    return parsePipeTable(lines);
  }

  if (lines.every((line) => line.includes('\t'))) {
    return fromRows(
      lines.map((line) => line.split('\t').map(normalizeCell)),
      true,
    );
  }

  if (lines.length >= 2 && lines.every((line) => line.includes(','))) {
    return fromRows(lines.map(parseCsvLine), true);
  }

  return undefined;
}

export function tableToMarkdown(table: TableData): string {
  const width = Math.max(
    table.headers.length,
    ...table.rows.map((row) => row.length),
    1,
  );
  const headers =
    table.headers.length > 0
      ? padRow(table.headers, width)
      : Array.from({ length: width }, (_, index) => `列 ${index + 1}`);
  const rows = table.rows.map((row) => padRow(row, width));
  const line = (cells: string[]) =>
    `| ${cells.map((cell) => escapeMarkdownCell(cell) || ' ').join(' | ')} |`;

  return [
    line(headers),
    `| ${headers.map(() => '---').join(' | ')} |`,
    ...rows.map(line),
  ].join('\n');
}

export function tableToHtml(table: TableData): string {
  const caption = table.caption ? `<caption>${escapeHtml(table.caption)}</caption>` : '';
  const width = Math.max(
    table.headers.length,
    ...table.rows.map((row) => row.length),
    1,
  );
  const headers =
    table.headers.length > 0
      ? padRow(table.headers, width)
      : Array.from({ length: width }, (_, index) => `列 ${index + 1}`);
  const head = `<thead><tr>${headers
    .map((cell) => `<th>${escapeHtml(cell)}</th>`)
    .join('')}</tr></thead>`;
  const body = table.rows.length
    ? `<tbody>${table.rows
        .map(
          (row) =>
            `<tr>${padRow(row, width)
              .map((cell) => `<td>${escapeHtml(cell)}</td>`)
              .join('')}</tr>`,
        )
        .join('')}</tbody>`
    : '';
  return `<table>${caption}${head}${body}</table>`;
}

export function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function escapeMarkdownCell(value: string): string {
  return value.replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
}

function parsePipeTable(lines: string[]): TableData | undefined {
  const rows = lines
    .map((line) => stripPipeEdges(line).split(/(?<!\\)\|/))
    .map((cells) => cells.map((cell) => normalizeCell(cell.replace(/\\\|/g, '|'))));
  const separatorIndex = rows.findIndex((row) =>
    row.every((cell) => /^:?-{3,}:?$/.test(cell)),
  );

  if (separatorIndex === 1) {
    return fromRows([rows[0], ...rows.slice(2)], true);
  }

  return fromRows(rows, true);
}

function stripPipeEdges(line: string): string {
  return line.replace(/^\s*\|/, '').replace(/\|\s*$/, '');
}

function fromRows(rows: string[][], hasHeader: boolean): TableData | undefined {
  const width = rows.reduce((max, row) => Math.max(max, row.length), 0);
  if (rows.length < 2 || width < 2) {
    return undefined;
  }

  const headers = hasHeader ? rows[0] : [];
  const bodyRows = hasHeader ? rows.slice(1) : rows;
  return {
    headers: padRow(headers, width),
    rows: bodyRows.map((row) => padRow(row, width)),
    hasHeader,
  };
}

function parseCsvLine(line: string): string[] {
  const cells: string[] = [];
  let current = '';
  let quoted = false;

  for (let index = 0; index < line.length; index += 1) {
    const character = line[index];
    if (character === '"') {
      if (quoted && line[index + 1] === '"') {
        current += '"';
        index += 1;
      } else {
        quoted = !quoted;
      }
    } else if (character === ',' && !quoted) {
      cells.push(normalizeCell(current));
      current = '';
    } else {
      current += character;
    }
  }

  cells.push(normalizeCell(current));
  return cells;
}

function normalizeCell(value: string): string {
  return value.replace(/\u00a0/g, ' ').replace(/\s+/g, ' ').trim();
}

function padRow(row: string[], width: number): string[] {
  return [...row, ...Array.from({ length: Math.max(0, width - row.length) }, () => '')];
}
