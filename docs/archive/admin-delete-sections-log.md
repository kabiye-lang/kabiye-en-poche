# Run notes: admin-delete-sections

Spec: `docs/archive/SPEC-admin-delete-sections.md`

- 2026-12-23, build: all of the spec. 5 new test cases, 4 fail on the base. The fifth (an error with another code stays the same object) passes on the base too, because the base changes no error. Commits d993b49 (tests), 1ce5826 (fix).
- 2026-12-23, browser checks in Chromium on the shared local stack: all pass. A section and an activity are deleted and leave their lesson tab, and then the empty lesson is deleted. A lesson with content says "This lesson still has 2 sections and 1 activity. Delete them first." All test rows are deleted.
- 2026-12-23, open: two clicks on Confirm less than about 30 ms apart send two deletes, because React-admin disables the button one moment after the click. The row is deleted, but the page can stay open with an error. Seen only with scripted clicks at 0 and 20 ms. At 30 to 100 ms there is one delete. Every React-admin confirm in the admin does this.
- 2026-12-23, final code: 143 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- 2026-12-23, verify: PASS. Fault seen on the base and gone on the branch, in Chromium. 2 tests added in 8a0ea9a, 145 tests pass. Two P3 from React-admin and the base provider, both older than this branch: two clicks within 30 ms on Confirm send two deletes, and a row that is already gone gives the raw text "Cannot coerce the result to a single JSON object".
- 2026-12-23, diff review of `6984790`: SHIP in the first round, no findings, by OpenCode `gpt-6-luna` (Codex at its limit). The two P3 of the verifier stay open in `review-notes/fix-admin-delete-sections.md`.
