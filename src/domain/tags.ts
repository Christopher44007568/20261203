import type { TagChangeMode } from '../types/domain'

export function normalizeTags(tags: readonly string[]): string[] {
  return [...new Set(tags.map((tag) => tag.trim()).filter(Boolean))]
}

export function splitTagText(text: string): string[] {
  return text
    .split(/[,，;；\n\t]/)
    .map((tag) => tag.trim())
    .filter(Boolean)
}

export function applyTagChange(
  currentTags: readonly string[],
  incomingTags: readonly string[],
  mode: TagChangeMode
): string[] {
  const incoming = normalizeTags(incomingTags)
  if (mode === 'replace') return incoming

  const result = new Set(normalizeTags(currentTags))
  if (mode === 'append') {
    incoming.forEach((tag) => result.add(tag))
  } else {
    incoming.forEach((tag) => result.delete(tag))
  }
  return [...result]
}
