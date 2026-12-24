# Run notes: admin-audio-saves

Spec: `docs/archive/SPEC-admin-audio-saves.md`

- 2026-12-23, build: all of the spec, 14 new tests, each failing on the base. Commit 46083e9.
- 2026-12-23, browser checks on a separate local stack, because the shared one has no `audio-takes` bucket. A double click on Create (Approved) makes one row, one private file and its public copy. Enter in the picker and in the dictionary search saves nothing. In Playwright's WebKit, untrimmed recordings are stored as `.m4a` and the show page plays them. Only the microphone was faked. Failed uploads, an 11 MB file, a refused approval, a failed row update, a trim error and a failed publication leave the edit page in the right state.
- 2026-12-23, verify: FAIL, one finding. After a save, Create was enabled again until the list showed, and a click then uploaded a second time. Test in cc49410.
- 2026-12-23, verify round 1: the flags stay set after an upload, as on the edit page. The spec is corrected. Commit 05828c1. In Chromium on the fixed code: constant clicking gives one upload and one row, and so do 5 runs with a processor slowed 4 times.
- 2026-12-23, final code: 126 unit tests, build and types pass. Lint did not run: `typescript-eslint` does not support the installed TypeScript 7.
- Open, older than this work: an uploaded file (not a recording) can still get the wrong extension. The typed name wins, and `audio/x-m4a` is not recognised, so an `.m4a` file saved under the name `keɖe` or `keɖe.webm` is stored as `.webm`.
- 2026-12-23, 15:34, diff review by OpenCode `gpt-6-luna` (Codex at its limit until 27 Dec, 07:15): SHIP in the first round. One P2 open, in `review-notes/fix-admin-audio-saves.md`: when the answer to an upload is lost, the edit page says "Nothing was saved", and a second try can leave one unused private file.
