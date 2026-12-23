# SPEC: admin-audio-search

Repo: kabiye-en-poche. Closes B4, B5 and R7 (`K-B7.md` rows 6 and 7, `K-G4` 4 and 5).

## The faults

- **B4.** The audio picker compares the typed text with the recording's name exactly as written (`audio-picker-modal.tsx:49`). Tone marks must match, and so must the Unicode form. A comma or a bracket breaks the query, and the page then says "No approved native audios found".
- **B5.** The name filter of the Audios list is `source="name"`, which means "equals".
- **R7.** That filter, the status filter and the Lesson filter of sections and activities exist in the code and never show. `AudioSearchFilter` hides `alwaysOn` inside a wrapper, where React-admin does not see it. The three others do not have it. The Lesson column shows a raw id.

## What changes

### New `admin/src/lib/audio-search.ts`

`export function audioSearchFilter(term: string): string | null`, the text of a PostgREST `or` filter, or `null` for a blank term.

- Three parts: `name.ilike`, `kbp_key.ilike` and `tags.cs`.
- `name` and `tags` use the trimmed term in NFC. `kbp_key` uses `kbpKey(term)` from `lib/kbp-key.ts`. That column holds the same key, without tones. Leave the part out when the term contains a digit, or when its key has fewer than two letters. The key drops digits and punctuation, so `a_12` would match every text with an `a` (owner, 23 Dec 2026, after the build).
- In the two `ilike` parts, put `\` before `\`, `%` and `_`, then add `%` at both ends.
- Quote each value for PostgREST: `"` at both ends, with `\` before each `\` and `"`. The tag goes in `{"…"}` with the same escape, and the whole is quoted again.

```ts
const quote = (v: string) => `"${v.replace(/[\\"]/g, (c) => `\\${c}`)}"`
const like = (v: string) => quote(`%${v.replace(/[\\%_]/g, (c) => `\\${c}`)}%`)
// name.ilike.${like(term)},kbp_key.ilike.${like(key)},tags.cs.${quote(`{${quote(term)}}`)}
```

Tested on the local API on 23 Dec 2026 with a recording named `KBR2 kéɖè, test "q" 50% (a)`: `kéɖè, test`, `"q"`, `50%`, `(a)`, `KEƉE` and the tag `mot, a` all find it. `nomatch,x` finds nothing and gives no error.

### `admin/src/components/audio-picker-modal.tsx`

- Use `query.or(audioSearchFilter(search))` when it is not `null`.
- An error shows `Could not search the recordings. Try again.` and not "No approved native audios found".
- An older answer that arrives late does not replace a newer one. Copy the `cancelled` flag and the 250 ms delay of `lexeme-lookup.tsx:19-35`.
- The filters `status = approved` and `source = native`, and the limit of 50, stay. When more than 50 recordings match, a line above the list says that only the 50 newest are shown (owner, 23 Dec 2026, after the build).

### `admin/src/data-provider.ts` and `audio-search-filter.tsx`

- The filter becomes `<TextInput source="q" label="Search by name, Kabiyè text or tag" resettable alwaysOn />`.
- `getList` for `audios`: take `q` out of `params.filter`. When `audioSearchFilter(q)` is not null, add it as the key `'or@'` with the value in brackets, `(…)`. In `ra-data-postgrest` 2.5.1 a blank operator sends the value as it is, so the request holds `or=(…)`. Do not use its `'@or'` form: it splits the term on spaces and quotes nothing.
- Every other list goes through unchanged.

### Filters that show

- `audio-list.tsx:38`: put the search `TextInput` directly in the array, with `alwaysOn` on it, and delete `audio-search-filter.tsx`. Add `alwaysOn` to the status `SelectInput`. The comment above the array ("No default value …") stays true and stays.
- `lesson-content-list.tsx:21` and `lesson-activity-list.tsx:21`: `alwaysOn` on the `ReferenceInput`, with an `AutocompleteInput` in place of the `SelectInput`, because there are more than 200 lessons. `filterToQuery={(text) => ({ 'title_en@ilike': text })}`, `optionText="title_en"`, `label="Lesson"`, sorted by `title_en`.
- `admin/src/App.tsx`: `recordRepresentation="title_en"` on the resources `lessons` and `units`, so the Lesson column shows a title.

## Edge cases

- A pending recording without a Kabiyè text has no key. Its name and tags still match.
- A name with tones in NFD, typed in NFC: the key part finds it when the recording has a text, unless the term has a digit or only one letter.
- `*` in a term works as a wildcard in PostgREST. Harmless.
- The filters of the list stay in the address and in the browser's store. An old stored filter `{ name: … }` has no field on the page any more. "Clear filters" is offered only when no row matches, so `getList` for `audios` drops the key (seen in Chromium, 23 Dec 2026).

`admin/AGENTS.md` line 2 applies: a filter changes the rows on the page, and the reviewed snapshots must stay tied to the selected rows. `ReviewedSelection` does not change.

## Who can read what

No table, column, policy, view or function changes. The search reads the same rows with the signed-in admin's rights.

## Done means

1. Regression tests, each failing on today's code:
   - B4 in a new `admin/src/lib/audio-search.test.ts`: the exact filter text for `kéɖè, (a)` in NFC and in NFD, which is the same, and for `50%` and `"q"`. The Kabiyè text part is left out for `a_12`, `kéɖè 2` and `(a)`.
   - B5 in `data-provider.test.ts`: `getList('audios', { filter: { q: 'kéɖè', status: 'pending' } })` calls the base provider with `or@` and `status`, and without `q`.
   - R7 in `audio-review-ui.test.tsx`: the Audios list shows the search field and the status field without a click.
2. By hand on a local stack: `kéɖè`, `keɖe` and `KEƉE` find the same recording in the picker and in the list. `a, b` gives no error. The Lesson filter of sections finds a lesson from three letters, and the column shows its title.
3. `pnpm --filter admin test`, `check-types` and `build` pass.
