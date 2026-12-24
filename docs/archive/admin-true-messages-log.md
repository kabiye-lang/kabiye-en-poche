# Run notes: admin-true-messages

Spec: `docs/archive/SPEC-admin-true-messages.md`

- 2026-12-24, build: faults 1, 2, 4 to 12. Fault 3 was fixed already. The new tests fail on the production files of `06f78b2`, each for its own fault. The next six rows are departures from the spec, or additions to it.
- Before each write, the data provider reads the session. Without one, the client sends its requests as a visitor, and the database answers as if the row did not exist. The admin would then say "deleted by someone else".
- A write refused with a 401 is shown as a failure. React-admin gives a success to the page when it signs the user out for the error, so a delete said "Element deleted".
- `checkAuth` keeps the page while there is unsaved work, as `checkError` does. Without this, a return to the tab after the session ended took the form away.
- When the editor leaves the page of an ended session, `SessionEnded` signs out.
- "The email or the password is wrong." is one more mapped code (`invalid_credentials`).
- `ReferenceManyField` in `lesson-edit.tsx` no longer retries three times before it shows the error. The other lists do not retry either.
- Open: a failed load of page 2 or later of a list. React-admin goes back to page 1 by itself (`useListController`).
- 2026-12-24, fix round after the diff review. When the audio is uploaded but the save of the review fields fails, the create page keeps the draft, and the next save writes only to the row of that upload. A 401 on a page that saves by hand signs the user out also when nothing is unsaved.
- Open: when the answer to that save is lost but the row was changed, the next save is refused with "This recording changed since you opened it." The check cannot tell the editor's own change from another person's.
- 2026-12-24, browser check in Chromium on the local stack, with simulated answers: 1, 2, 4, 5, 7, 8, 9, 11 and 12, and the second save of an uploaded audio (one upload only). All as in the spec. The test rows are removed.
- 2026-12-24, diff review by OpenCode (gpt-6-luna): BLOCK (one P0, one P1), then SHIP after the fix round `adac093`. No open finding.
