# Run notes: admin-unsaved-work

Spec: `docs/specs/SPEC-admin-unsaved-work.md`

- 2026-12-23, build: all of the spec, 4 new tests. The B10 and B11 tests fail on the base. The other two fail on the first version of the spec. Commit c07a098.
- 2026-12-23, two faults of the first spec, found in Chromium and fixed. A delete of a changed row asked, because `react-hook-form` 7.91 keeps the form dirty after React-admin's reset. An untouched activity opened from its lesson asked, because the prefilled `lesson_id` counts as a change. The spec is corrected.
- 2026-12-23, one addition to the spec: Kabiyè text and the other review fields on the audio create page count as unsaved work too.
- 2026-12-23, browser checks in Chromium on the shared local stack, final code: 53 checks that a question comes, 27 pages opened and left untouched, 42 checks of saves, deletes, tabs, log out, refused saves and the deep link. All pass. The microphone was fake. The answer of the upload function was faked for the checks after an upload.
- 2026-12-23, final code: 130 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Corrected after verify round 1: a section saved while a recording waited in its closed picker. This note first said that the question comes after the save. That was true only on the create page. On an existing section the recording was lost with no question. Both are fixed, see round 1 below.
- Open, older than this work: the form check of the activity page refuses to save a `multiple_choice` activity whose `correct_answer` is a plain string ("The form is not valid"). Such rows exist in the curriculum data.
- 2026-12-23, verify: not done. The `verifier` was started on `3abeb25` and stopped at once, because the session reached its usage limit. It left no result, no file and no test row. Next: stage 3b from the start, then the diff review.
- 2026-12-23, verify: FAIL, three P2 findings. A save lost the recording that waited in a picker, "no" could store a new section twice, and text typed during a save was lost. Tests in 375b6e7.
- 2026-12-23, verify round 1: a save now asks about the recording before it stores anything. The form and the fields of both audio pages are locked (`inert`) while a save runs. The tab rule of the blocker is only for lessons. The spec is corrected.
- The verifier's test "asks about text typed while a save was running" is replaced, on the coordinator's decision: it now proves that nobody can type during a save. A question after the save would let "no" keep a form that is already stored.
- 2026-12-23, round 1 in Chromium: 52 new checks pass (recording in a picker with "no", "yes" and a refused save, typing during a slow save, Back during a slow save, offline). The first scripts pass again: 53, 27 and 42 checks.
- 2026-12-23, seen once and not reproduced: "resets an approved draft when a refetch shows a replaced file" in `audio-review-ui.test.tsx` failed in one run, because its message had already left the screen. It passed in every later run, also under load.
- Left as they are, from the verify: a sign-out that fails after "yes" (P3-1), a question after an undone change in a section (P3-2), and two Back calls in one instant (P3-4).
- 2026-12-23, diff review of `6ca1103`: SHIP in the first round, by the Claude `reviewer` agent (same vendor). Codex was at its limit until 27 Dec, 07:15, and OpenCode was not used, by the owner's rule. Two P2 and three P3, all open, in `review-notes/fix-admin-unsaved-work.md`.
- 2026-12-23, final code: 133 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
