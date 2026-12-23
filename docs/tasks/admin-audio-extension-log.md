# Run notes: admin-audio-extension

Spec: `docs/specs/SPEC-admin-audio-extension.md`. The owner answered yes to question 1: refuse other formats.

- 2026-12-23, build: the extension and the type of a stored file come from its first bytes. Tests in 0d27cc2, fix in bdc8a54.
- Regression tests on the code of `14f27d4`, with the old second argument `keɖe`, then `keɖe.webm`: MP4 bytes as `audio/x-m4a` and as `video/webm` fail both times. Example: `expected '1798054907782-c6beadc8.webm' to match /\.m4a$/`.
- On bdc8a54: 138 admin tests, `check-types` and `build` pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Trial merge with `fix/admin-audio-search` at 333b8ca (`fix/admin-layout-keyboard` did not exist): a plain `git merge` has a conflict in `audio-create.tsx` and in `audio-edit.tsx`. The other branch indents both forms by one more level, and the `accept` line is inside. `git merge -Xignore-space-change` has no conflict, and 169 admin tests and `check-types` pass on the result. It leaves the two `accept` lines 2 spaces short: indent them by hand.
- 2026-12-23, verify, on a separate local stack with the real `upload-audio` function: every browser check of "Done means" 3 holds in WebKit, Chromium and Firefox. The type is the same in the row, in storage and in the HTTP answer. On `14f27d4` the same `.m4a` cases give `.webm`, and the show page cannot load them. Two tests added in 6b7333a (an AVI file, an MP3 of 22 kHz). 141 admin tests, `check-types` and `build` pass.
- The verifier said FAIL for "Done means" 5 only. `fix/admin-layout-keyboard` (163f7e9) has the same two conflicts, and the same merge option solves them. No fix round: the code has no fault.
- Seen on the other branches, with or without this work, on a busy machine: `audio-review-ui.test.tsx:112` fails now and then (4 of 15 runs on `fix/admin-audio-search` alone), and two tests of `header.test.tsx` on `fix/admin-layout-keyboard` time out. The second was run with the packages of this worktree, so check it in its own.
- Not checked: the real file window, a real microphone, Safari itself, an iPhone, the hosted project.
