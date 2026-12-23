# Run notes: admin-audio-search

Spec: `docs/specs/SPEC-admin-audio-search.md`

- 2026-12-23, build: all of the spec. The regression tests for B4, B5 and R7 fail on the base (B4 because the module does not exist there) and pass after the fix. Commits 85c958e (tests), c6e89e6 (fix).
- 2026-12-23, old stored filter `{ name: … }`: when it matched a recording, the list showed only that row and no "Clear filters". `getList` for `audios` now drops the key. The spec says so.
- 2026-12-23, browser checks in Chromium on the shared local stack: all pass. `kéɖè`, `keɖe` and `KEƉE` find the same recording in the picker and in the Audios list. `a, b` gives no error. The picker shows its error text on a failed request (simulated), and a late older answer does not replace a newer one. In sections and activities, `vow` finds "Vowel Length", and the Lesson column shows titles. The 3 test rows are deleted.
- 2026-12-23, final code: 151 unit tests, types and build pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- 2026-12-23, open: a short term matches widely, because the key keeps only letters. `(a)` searches the key for `a` and finds most recordings. This is what the spec asks for.
- 2026-12-23, verify: PASS. The base shows B4, B5 and R7 on the local stack, and the branch does not. 745 search terms (random and hostile) sent to the local API gave the same rows as a plain text comparison. Checked in Chromium: the picker from the activity editor, bulk approve with a search and a status filter, export, paging, and the Lesson filter. 3 tests added: a late answer and a failed search in the picker, and the old stored `name` filter. 154 unit tests, types and build pass. Lint did not run (TypeScript 7).
- 2026-12-23, diff review of `27a8fb0`: SHIP in the first round, by the Claude `reviewer` agent (Codex at its limit, OpenCode skipped by the lane rule). One P2 closed with the verifier's log, one P2 and seven P3 open in `review-notes/fix-admin-audio-search.md`.
