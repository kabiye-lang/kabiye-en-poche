# Run notes: admin-required-text

Spec: `docs/archive/SPEC-admin-required-text.md`

- 2026-12-23, build: all of the spec, 2 regression tests. Both fail on the base. Commits b14e9d3 (tests), dddec9a (fix).
- 2026-12-23, browser checks in Chromium on the shared local stack: 115 checks pass. Spaces only are refused on the 7 create and 7 edit forms, and a normal row is created on each. All test rows are deleted.
- 2026-12-23, verify: FAIL, one P3. On an activity, the error of the old type stayed after a change to a valid type. The `form-error.tsx` change made it visible. Test in 6d3b276.
- 2026-12-23, verify round 1: fixed in d824f11, inside `ActivityDataFormInput`. 24 browser checks pass on the activity create and edit pages. The spec has the addition.
- 2026-12-23, final code: 138 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Merge with `fix/admin-markdown-safe`: one conflict in `markdown-input.tsx`. Keep the outer `<div>` of that branch and the label with ` *` of this one. That branch imports `@uiw/react-md-editor/nohighlight`, so the `vi.mock` path in `required-text.test.tsx` must change to it.
- 2026-12-23, diff review of `1e7b985`: SHIP in the first round, by the Claude `reviewer` agent (same vendor). Two P3, open, in `review-notes/fix-admin-required-text.md`.
