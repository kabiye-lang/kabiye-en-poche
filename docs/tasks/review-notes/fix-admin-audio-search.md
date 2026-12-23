# Review notes: fix/admin-audio-search

Reviewer: the Claude `reviewer` agent, the same vendor as the author. Codex was at its limit until 27 Dec 2026, 07:15, and the owner's lane rule skips OpenCode for a section that only reads and filters. Verdict on `27a8fb0`, 23 Dec 2026: SHIP, first round.

Closed without a change:

- [P2] A Lesson filter search of several words is sent as `title_en[0]=…&title_en[1]=…`, and the reviewer could not check that the API accepts it. It does: in the verifier's run, searches of two to seven words gave 200 and only the matching lesson.
- [P2] The key drops digits, so `a_12` searched the Kabiyè text for `a` and could push the wanted recording out of the picker's 50. Closed in `333b8ca` and `5b98aa9`: a term with fewer than two letters skips the key, with or without a digit, and the picker says when its list is cut.

Follow-up review of `333b8ca`, 23 Dec 2026, by the Claude `reviewer` agent (Codex still at its limit): SHIP, first round. It found that a term with a digit followed tone marks again. Closed in `5b98aa9`.

Review of `5b98aa9`, 23 Dec 2026, by the Claude `reviewer` agent (Codex still at its limit): SHIP, first round.

Open, from the reviewer:

- [P3] A short word with a number can still match widely: `ka_12` also searches the Kabiyè text for `ka`. The picker says when its list is cut.
- [P3] No test covers the "50 newest" line. The line was checked in Chromium.
- [P3] A recording whose whole text is one letter is no longer found by that text, only by its name or tags.
- [P3] The Lesson filters and the titles in the Lesson column have no test.
- [P3] `admin/src/components/audio-picker-modal.test.tsx`: the two tests start typing before the first blank search, 250 ms after the picker opens. A very slow machine can fail them.
- [P3] The picker's field still says "Search by name...", and it also searches the Kabiyè text and the tags.

Open, from the verifier:

- [P3] Audios list: a selected row stays selected when a new search hides it, and Approve then acts on it. The toolbar shows the count only. This is React-admin's normal behaviour, but the filters did not show before.
- [P3] "Select all" over more than one page, then Approve: refused with "Select these rows again before approving", and nothing is saved. Older than this branch.
- [P3] A search text of 3,000 characters gives HTTP 414.
- [P3] A number typed by hand in the address (`?filter={"q":5}`) should make the list fail. Read in the code, not run.
- [P3] `audio-review-ui.test.tsx`, "resets an approved draft when a refetch shows a replaced file": failed once under load. It reads a message that goes away when the page returns to the list. Not from this branch.
