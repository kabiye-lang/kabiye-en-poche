# Run notes: admin-layout-keyboard

Spec: `docs/archive/SPEC-admin-layout-keyboard.md`

- 2026-12-23, build: all of the spec. The two regression tests (R1, R6) fail on the base and pass after the change.
- 2026-12-23, R1 in Chromium and WebKit: the header does not scroll sideways at 375, 768, 1023, 1024 and 1440 px (before, the row was 802 px wide at 375). The seven links are 44 px high and close the panel, as do Escape, a second click, "back" and a wider window. At 1024 px the bar fits in Andika, with 96 px free between "Topics" and a 22-letter e-mail address. The bar under 1024 px is 60 px high (72 px before), and the page starts at 64 px.
- 2026-12-23, R2: the narrowest example field is 341 px at 375, 321 at 768, 297 at 1024 and 285 at 1440.
- 2026-12-23, R3: `2px solid rgb(10, 10, 10)` after Tab, none after a mouse click, on Save, Delete, tabs, row Edit and the page size. Both buttons of the delete question show it after Tab. An open menu cut the outline of its items, so `MuiMenuItem` has the inner outline too.
- 2026-12-23, B3 in Chromium and WebKit, in dev and in the production build: both font files load, and `kábɩ̀yɛ́` is right in a list, a text field, the Markdown field and its preview. The caret stands at the end of the text after 40 letters.
- 2026-12-23, final code: types and build pass. The first full test run had one failure of 160, the known unstable test "resets an approved draft when a refetch shows a replaced file" in `audio-review-ui.test.tsx`, on a machine under load. The next four runs passed, 160 of 160. Lint did not run (TypeScript 7).
- 2026-12-23, the 2 test rows are deleted.
- 2026-12-23, open: Tab does not leave the Markdown field (it types spaces). The spec has the detail.
- 2026-12-23, open: at 375 px five list tables are wider than the screen. Units and lessons were before, and the Edit column adds 23 to 66 px.
- 2026-12-23, verify step skipped: layout, font and keyboard focus only. The browser checks of the spec cover it.
- 2026-12-23, diff review of `5c83b39`: SHIP in the first round, by the Claude `reviewer` agent (Codex at its limit, OpenCode skipped by the lane rule). Five P3 open in `review-notes/fix-admin-layout-keyboard.md`. No code change after it.
- 2026-12-23, gates run again by the loop session on the same code, one after the other: 160 unit tests, types and build pass.
