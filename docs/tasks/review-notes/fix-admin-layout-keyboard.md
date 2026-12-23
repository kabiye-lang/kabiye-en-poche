# Review notes: fix/admin-layout-keyboard

Reviewer: the Claude `reviewer` agent, the same vendor as the author. Codex was at its limit until 27 Dec 2026, 07:15, and the owner's lane rule skips OpenCode for a section that changes only layout, font and keyboard. Verdict on `5c83b39`, 23 Dec 2026: SHIP, first round. No P0, P1 or P2.

Open, from the reviewer:

- [P3] `admin/src/components/header.tsx`: below 1024 px, a click on a link by keyboard removes the link from the page, so the focus falls to the top of the page. The spec asks for the focus to go back on Escape only.
- [P3] `admin/src/components/header.test.tsx`: no test covers the close on a link, on "back" or on a wider window, nor the wide bar. All were checked in Chromium and WebKit.
- [P3] The eight lists: every row link is named "Edit", so a screen reader cannot tell the rows apart. The Audios list had this already.
- [P3] `admin/src/index.css`: code between backticks in the Markdown preview keeps a monospace font, so tone marks can still be wrong there. None of the 954 sections in the local copy has a backtick.
- [P3] `examples-input.tsx`: Tab skips the buttons that move or remove an example, because they show only under the mouse. Older than this branch.

Open, from the build:

- Tab types spaces in the Markdown field, so a keyboard user cannot leave it. Older than this branch. `fix/admin-markdown-safe` (section 4 of the same batch) fixes it with `defaultTabEnable`.
- At 375 px, five list tables are wider than the screen. The Edit column adds 23 to 66 px. Units and lessons were too wide before. Lesson activities, alphabet and CMS pages were not.
