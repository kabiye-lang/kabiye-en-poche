# SPEC: admin-delete-sections

Repo: kabiye-en-poche. Closes R4 (`K-G4` 1).

## The fault

A section or an activity cannot be deleted anywhere in the admin. Their edit pages have their own toolbar with Save only (`lesson-content-edit.tsx:37`, `lesson-activity-edit.tsx:32`), and the lists have no delete. A lesson that has one cannot be deleted either, and the editor sees the raw database text `update or delete on table "lessons" violates foreign key constraint …`.

## What changes

### `lesson-content-edit.tsx` and `lesson-activity-edit.tsx`

Add a `DeleteButton` to the toolbar, after Save, at the other end of the bar (`<Toolbar sx={{ justifyContent: 'space-between' }}>`). Copy the props of `AudioEditActions` in `audio-edit.tsx:36`:

- `mutationMode="pessimistic"`, so a question comes first and the row leaves the page only after the server's answer.
- `confirmColor="warning"`.
- `confirmTitle`: `Delete this section?` or `Delete this activity?`
- `confirmContent`: `Learners will no longer see it. This cannot be undone.`
- `redirect`: the lesson's own tab, `/lessons/<lesson_id>/1` for a section and `/lessons/<lesson_id>/2` for an activity. The list when there is no lesson. The page's Cancel button builds the same address from `useRecordContext()`.

### `admin/src/data-provider.ts`

In `delete`, for the resource `lessons` only: when the base provider fails with code `23503` (in `body.code`, see `readableWriteError`), count the lesson's rows in `lesson_contents` and `lesson_activities` (`select('*', { count: 'exact', head: true })`). Throw `This lesson still has <n> sections and <m> activities. Delete them first.` When both counts are 0 or a count fails: `This lesson is still used by other content. Delete that first.`

The database keeps its rule. Nothing deletes a lesson's content in one go.

## Edge cases

- Nothing in the database refers to a section or an activity, so their delete cannot be refused for that reason.
- Installed apps read lessons from the server. A learner who has the lesson open keeps the old copy until the next load. A learner in the middle of the lesson starts it again after the delete, because the app drops a half-done lesson when its steps changed (`fingerprintLesson`, `mobile/src/utils/lesson-session.ts`). The app does that on purpose, and an edit of an activity does the same today. Lessons already done stay done.
- Another editor has the deleted section open: their save says "deleted by someone else" (`admin-edit-conflicts`).
- Unsaved text on the page and then Delete: the question of `admin-unsaved-work` does not come a second time after the delete.
- Two clicks on Confirm: React-admin disables the button while the request runs. It does so one render after the click, so two clicks within about 30 ms send two requests. The row is deleted once, and the second answer shows an error. A normal double click sends one request. Every confirmed delete in the admin does this, so nothing changes here.

## Who can read or change what

No table, column, policy, view or function changes. The delete uses the signed-in admin's rights. The policies `lesson_contents_admin_delete` and `lesson_activities_admin_delete` (kbp-content, `20261102120000_captured_security.sql:211,221`) allow it to the ADMIN role only.

## Done means

1. Regression tests, each failing on today's code:
   - in a new `admin/src/resources/lesson-contents/delete-section.test.tsx`: the section edit page has a Delete button. A click shows the question and calls nothing. Confirm calls `delete` once with the section's id and the page goes to `/lessons/<id>/1`. Cancel calls nothing. The same case runs for the activity page, which goes to `/lessons/<id>/2`.
   - in `data-provider.test.ts`: a refused lesson delete with code `23503` gives the message with the two counts, a failed count gives the second message, and an error with another code passes through unchanged.
2. By hand on a local stack: delete a section and an activity, and the lesson tab no longer lists them. Then delete the empty lesson.
3. `pnpm --filter admin test`, `check-types` and `build` pass.
