import { kbpKey } from '@/lib/kbp-key'

/** A value quoted for PostgREST, so a comma, a bracket or a quote in it stays text. */
const quote = (value: string) => `"${value.replace(/[\\"]/g, (c) => `\\${c}`)}"`

/** A quoted "contains" pattern, in which `%`, `_` and `\` of the term stand for themselves. */
const contains = (value: string) => quote(`%${value.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)

/**
 * The key of a term, or null when it says too little to search the Kabiyè text with: the key
 * drops digits, so `a_12` would find every text with an `a`, and so would a single letter.
 */
function searchKey(text: string): string | null {
  const key = kbpKey(text)
  return !/\p{N}/u.test(text) && (key.match(/\p{L}/gu) ?? []).length > 1 ? key : null
}

/**
 * The text of the PostgREST `or` filter that finds recordings by name, Kabiyè text or tag,
 * or null for a blank term. The key part ignores tone marks and case, as `kbp_key` does.
 */
export function audioSearchFilter(term: string): string | null {
  const text = term.trim().normalize('NFC')
  if (!text) return null
  const key = searchKey(text)
  return [
    `name.ilike.${contains(text)}`,
    ...(key ? [`kbp_key.ilike.${contains(key)}`] : []),
    `tags.cs.${quote(`{${quote(text)}}`)}`,
  ].join(',')
}
