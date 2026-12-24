# SPEC: admin-edit-conflicts

Repo: kabiye-en-poche. Closes B9 (`K-B8.md` row 7, K2-27).

## The fault

Two editors open the same lesson, section or activity. Both change the same field. The second save replaces the first, and both see "Element updated". The first editor's text is lost and nobody knows.

`admin/src/data-provider.ts` guards only `audios`. Every other resource goes straight to `baseDataProvider.update`, which sends `PATCH ?id=eq.<id>` with the changed fields and no check.

## What changes

A save of any other resource is refused when a field that this editor changed was also changed by someone else since this editor opened the page. Different fields are still both kept, as today.

### `admin/src/data-provider.ts`

1. Turn `storedAudios(ids)` into a general `storedRows(resource, ids)`. Keep `storedAudios(ids)` as a call to it, so the audio code does not change. Keep `readFailure` for a failed read.
2. In `update`, replace `if (resource !== 'audios') return baseDataProvider.update(resource, params)` with a call to a new `updateContent(resource, params)`:
   - `changed` = `Object.keys(changedFields(params.data, params.previousData))` (the helper exists, and it leaves the id out).
   - Nothing changed, or no `params.previousData`: call the base provider as today.
   - Read the stored row. No row: throw `This page was deleted by someone else. Nothing was saved. Copy your text before you leave.`
   - A field conflicts when the stored value differs from `previousData` and also differs from the new value. Compare with `JSON.stringify(value ?? null)`, as `changedFields` compares.
   - A conflict: throw `Not saved: someone else changed <fields> while this page was open. Copy your text, reload the page, then make your change again.` `<fields>` is the list of column names with `_` replaced by a space, for example `title en, examples`.
   - No conflict: call the base provider with the same params. It sends only the fields that differ from `previousData` (`getChanges`, `ra-data-postgrest` 2.5.1), so another editor's change to a different field stays.
   - Every edit page uses React-admin's `<Edit>`, which always passes `previousData`. The branch without it is for direct calls in code.

The page keeps the typed text after a refused save, because the edit pages are pessimistic. The message shows as the usual red notification.

### Limits, accepted

- This is a check and not a lock. The read and the write are two requests. When another save lands between them, it is still replaced. That window is the time of one request: some 100 ms, more on a slow line. Today the window is the whole time the page is open. A full lock needs an `updated_at` column with a trigger on 7 tables, a production migration and an order between the migration and the deploy. The owner accepted the check alone on 23 Dec 2026.
- `examples` and `data` are one JSON column each. Two editors who change two different examples of one section conflict, and the second one is told. That is wanted: today the first one's example goes back to the old text.
- `create`, `delete` and `updateMany` of the other resources do not change.

## Patterns to copy

- `changedFields`, `storedAudios`, `readFailure` and `CHANGED_SINCE_OPENED` in the same file.
- Tests: `admin/src/data-provider.test.ts` (its fake client and fake base provider).

`admin/AGENTS.md`, line 1 applies to audio writes only: do not route audio through the new function. Line 2 ("Keep reviewed snapshots tied to drafts") applies in spirit: compare with `params.previousData`, never with a fresh read.

## Who can read what

No table, column, policy, view or function changes. The new read uses the signed-in admin's own rights.

## Done means

1. Regression test in `data-provider.test.ts`, which fails on today's code: the stored `title_en` changed after opening, the editor changes `title_en`, the update rejects with "Not saved" and names `title en`, and the base provider's `update` is not called. In the same test: the stored `title_fr` changed and the editor changes `title_en`, and the update goes through.
2. By hand on a local stack, with two tabs on one section: the second save of the same Markdown field shows the message, the typed text is still on the page, and the database holds the first save. A second click on Save is refused again. With one tab on `title_en` and the other on `title_fr`, the database holds both changes.
3. By hand: a row deleted in another tab gives the "deleted by someone else" message.
4. `pnpm --filter admin test`, `check-types` and `build` pass.
