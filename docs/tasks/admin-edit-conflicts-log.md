# Run notes: admin-edit-conflicts

Spec: `docs/specs/SPEC-admin-edit-conflicts.md`

- 2026-12-23, build: `updateContent` checks every resource except audios before a save. One deviation from the spec: the comparison ignores key order, undefined keys and empty objects inside a JSON column, and only the fields that really changed are sent. The section form adds `note: {}` to every example, so a title save used to resend `examples`. Commit 9d6a2fe.
- 2026-12-23, browser check with two editors on the local stack, all eight resources: 27 of 27. Own rows deleted.
- 2026-12-23, verify: FAIL, one regression. A save that changes only a letter's ID reported success and saved nothing. Test in 343aa2c.
- 2026-12-23, verify round 1: that save now says "The ID cannot be changed. Nothing was saved." 110 tests, build and types pass. Commit 5d6544d.
