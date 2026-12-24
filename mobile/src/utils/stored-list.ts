import AsyncStorage from '@react-native-async-storage/async-storage'

/** Where the raw text of a damaged list is kept, for a later repair. No screen shows it. */
export const damagedKey = (key: string) => `${key}_damaged`

/**
 * The stored list, to be changed and written back. Throws when it cannot be read.
 *
 * The phone holds the only copy, so a write never starts from a list that could not be
 * read. A failed read may still have good text behind it: the caller must write nothing.
 * A damaged text fails the same way every time, so its raw text is copied aside and the
 * valid entries are returned.
 */
export async function readListForWrite<T>(key: string, isValid: (item: unknown) => item is T): Promise<T[]> {
  const raw = await AsyncStorage.getItem(key).catch(() => AsyncStorage.getItem(key))
  if (raw === null) return []

  const items = parseList(raw)
  const valid = items?.filter(isValid) ?? []
  if (!items || valid.length < items.length) await keepDamagedCopy(key, raw)
  return valid
}

/** The parsed list, or `undefined` when the text does not parse or is not a list. */
function parseList(raw: string): unknown[] | undefined {
  try {
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : undefined
  } catch {
    return undefined
  }
}

/** Add the raw text to the damaged copy, once. Throws on failure, so the caller does not
 *  overwrite a text that has no copy. */
async function keepDamagedCopy(key: string, raw: string): Promise<void> {
  const copyKey = damagedKey(key)
  const copy = await AsyncStorage.getItem(copyKey)
  // Compared as whole lines: a text cut short is part of a longer copy, but not the same text.
  if (copy && `\n${copy}\n`.includes(`\n${raw}\n`)) return
  await AsyncStorage.setItem(copyKey, copy ? `${copy}\n${raw}` : raw)
}
