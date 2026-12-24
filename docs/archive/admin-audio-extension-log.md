# Run notes: admin-audio-extension

Spec: `docs/archive/SPEC-admin-audio-extension.md`. The owner answered yes to question 1: refuse other formats.

- 2026-12-23, build: the extension and the type of a stored file come from its first bytes. Tests in 0d27cc2, fix in bdc8a54.
- Regression tests on the code of `14f27d4`, with the old second argument `keɖe`, then `keɖe.webm`: MP4 bytes as `audio/x-m4a` and as `video/webm` fail both times. Example: `expected '1798054907782-c6beadc8.webm' to match /\.m4a$/`.
- On bdc8a54: 138 admin tests, `check-types` and `build` pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Trial merge with `fix/admin-audio-search` at 333b8ca (`fix/admin-layout-keyboard` did not exist): a plain `git merge` has a conflict in `audio-create.tsx` and in `audio-edit.tsx`. The other branch indents both forms by one more level, and the `accept` line is inside. `git merge -Xignore-space-change` has no conflict, and 169 admin tests and `check-types` pass on the result. It leaves the two `accept` lines 2 spaces short: indent them by hand.
- 2026-12-23, verify, on a separate local stack with the real `upload-audio` function: every browser check of "Done means" 3 holds in WebKit, Chromium and Firefox. The type is the same in the row, in storage and in the HTTP answer. On `14f27d4` the same `.m4a` cases give `.webm`, and the show page cannot load them. Two tests added in 6b7333a (an AVI file, an MP3 of 22 kHz). 141 admin tests, `check-types` and `build` pass.
- The verifier said FAIL for "Done means" 5 only. `fix/admin-layout-keyboard` (163f7e9) has the same two conflicts, and the same merge option solves them. No fix round: the code has no fault.
- Seen on the other branches, with or without this work, on a busy machine: `audio-review-ui.test.tsx:112` fails now and then (4 of 15 runs on `fix/admin-audio-search` alone). Two tests of `header.test.tsx` failed on `fix/admin-layout-keyboard` at 163f7e9 only because its build was not committed yet.
- Not checked: the real file window, a real microphone, Safari itself, an iPhone, the hosted project.
- 2026-12-23, 22:34, diff review by OpenCode `gpt-6-luna` (Codex at its limit until 27 Dec, 07:15): NEEDS WORK, one P1, no finding in the code. It says that "Done means" 5 is not met, because a plain trial merge has a conflict. No fix round used: the change of the criterion is the owner's decision.
- 2026-12-23, trial merge again, with section 9 finished (`5c83b39`): a plain merge has the same two conflicts. With `-Xignore-space-change` and the two `accept` lines indented, 175 admin tests, `check-types` and `build` pass.
- 2026-12-23, the owner changed "Done means" 5: a trial merge with `-Xignore-space-change`, with the `accept` value and the wrapper of section 3 in both files, and the admin tests passing. The trial merge above meets it.
- 2026-12-23, 22:39, recheck by the same reviewer (OpenCode `gpt-6-luna`): SHIP, the P1 is fixed, no new P0 or P1. The review note is removed: it held no open finding, only the sentence "No new P0/P1 findings", read by the tool as a P0.
