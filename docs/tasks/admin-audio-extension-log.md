# Run notes: admin-audio-extension

Spec: `docs/specs/SPEC-admin-audio-extension.md`. The owner answered yes to question 1: refuse other formats.

- 2026-12-23, build: the extension and the type of a stored file come from its first bytes. Tests in 0d27cc2, fix in bdc8a54.
- Regression tests on the code of `14f27d4`, with the old second argument `keɖe`, then `keɖe.webm`: MP4 bytes as `audio/x-m4a` and as `video/webm` fail both times. Example: `expected '1798054907782-c6beadc8.webm' to match /\.m4a$/`.
- On bdc8a54: 138 admin tests, `check-types` and `build` pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Trial merge with `fix/admin-audio-search` at 333b8ca (`fix/admin-layout-keyboard` did not exist): a plain `git merge` has a conflict in `audio-create.tsx` and in `audio-edit.tsx`. The other branch indents both forms by one more level, and the `accept` line is inside. `git merge -Xignore-space-change` has no conflict, and 169 admin tests and `check-types` pass on the result. It leaves the two `accept` lines 2 spaces short: indent them by hand.
- Not run in this build: the checks on a local Supabase stack in Chromium and WebKit ("Done means" 3).
