# Review notes: fix/admin-unsaved-work

Open findings from the diff review of `6ca1103` (2026-12-23, loop, SHIP). Reviewer: the Claude `reviewer` agent, the same vendor as the author. Codex was at its limit until 27 Dec, 07:15, and OpenCode was not used, by the owner's rule. The reviewer found all of them by reading the code. Tick a box when handled.

- [x] [P2] `admin/src/components/form-unsaved-work.tsx:35`: a save that waits offline can ask on another page. Save offline, leave with "yes", type on a new page, go online: the old save then asks about the new page's work, and "OK" loses it. Fix: ask only while the form is mounted (`form.current ? otherWork() : null`). Fixed in `6a463fe`, recheck by the same reviewer: FIXED.
- [x] [P2] `admin/src/components/unsaved-work.test.tsx`: no test runs a save that succeeds through `guardSave`, so `release()` could be deleted and the tests would still pass. The two picker tests do not prove that "no" stores nothing. Fix: one test of a successful create with no question, and exact call counts in the picker tests. Fixed in `6a463fe`, recheck by the same reviewer: FIXED.
- [ ] [P3] `admin/src/components/audio-picker-modal.tsx:39`: a recording in a closed picker is lost with no question when its example is removed, or when the activity type is changed. Outside the spec.
- [ ] [P3] `admin/src/hooks/use-unsaved-work.ts:52`: a slow delete that ends after the editor opened another form clears that form's guard too. Fix: remove only the keys that were on the list when the delete started.
- [ ] [P3] `admin/src/hooks/use-unsaved-work.ts:50` and the spec, "Every form": the text says that `onSettled` runs before the redirect. It runs after it. The result is right only because the blocker waits one tick (`setTimeout`) and tests again. Correct the sentence, and do not remove the `setTimeout`.

Known limit, from the recheck of `6a463fe` (read, not run):

- [ ] [P2] React-admin itself, also on the base branch: save a row on a slow or missing network, leave with "yes", open the same row again and type. The late save then resets the form to the saved row, and the new text can be lost with no question.

Open from the verifier, left as they are:

- [ ] [P3] `admin/src/hooks/use-unsaved-work.ts:13`: after "Log out" and "yes", a sign-out that fails leaves the page with its guard off. The next click goes to `/login`.
- [ ] [P3] `admin/src/components/form-unsaved-work.tsx`: a section example that is changed and then changed back still asks. So does a new form with a field typed in and cleared.
- [ ] [P3] `admin/src/components/unsaved-work-blocker.tsx`: two Back calls in the same instant put the URL and the page out of step. Seen from a script only.
