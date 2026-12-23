# Run notes: admin-unsaved-work

Spec: `docs/specs/SPEC-admin-unsaved-work.md`

- 2026-12-23, build: all of the spec, 4 new tests. The B10 and B11 tests fail on the base. The other two fail on the first version of the spec. Commit c07a098.
- 2026-12-23, two faults of the first spec, found in Chromium and fixed. A delete of a changed row asked, because `react-hook-form` 7.91 keeps the form dirty after React-admin's reset. An untouched activity opened from its lesson asked, because the prefilled `lesson_id` counts as a change. The spec is corrected.
- 2026-12-23, one addition to the spec: Kabiyè text and the other review fields on the audio create page count as unsaved work too.
- 2026-12-23, browser checks in Chromium on the shared local stack, final code: 53 checks that a question comes, 27 pages opened and left untouched, 42 checks of saves, deletes, tabs, log out, refused saves and the deep link. All pass. The microphone was fake. The answer of the upload function was faked for the checks after an upload.
- 2026-12-23, final code: 130 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Open, by design: a section is saved while a recording waits in its closed picker. The question comes after the save, because the recording would be lost. On the create page, "no" then shows the form of a section that is already stored, and a second Save would store it twice.
- Open, older than this work: the form check of the activity page refuses to save a `multiple_choice` activity whose `correct_answer` is a plain string ("The form is not valid"). Such rows exist in the curriculum data.
- 2026-12-23, verify: not done. The `verifier` was started on `3abeb25` and stopped at once, because the session reached its usage limit. It left no result, no file and no test row. Next: stage 3b from the start, then the diff review.
