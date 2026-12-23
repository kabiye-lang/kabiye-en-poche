# Review notes: fix/admin-audio-search

Reviewer: the Claude `reviewer` agent, the same vendor as the author. Codex was at its limit until 27 Dec 2026, 07:15, and the owner's lane rule skips OpenCode for a section that only reads and filters. Verdict on `27a8fb0`, 23 Dec 2026: SHIP, first round.

Closed without a change:

- [P2] A Lesson filter search of several words is sent as `title_en[0]=…&title_en[1]=…`, and the reviewer could not check that the API accepts it. It does: in the verifier's run, searches of two to seven words gave 200 and only the matching lesson.

Open, from the reviewer:

- [P2] `admin/src/lib/audio-search.ts`, with the limit of 50 in `audio-picker-modal.tsx`: the key drops digits and punctuation, so `a_12` also searches the Kabiyè text for `a`. The picker shows the 50 newest matches, so an older recording with that name can be missing, and nothing says that the list is cut. The spec asks for this search. Possible change: leave the key out when the term holds a digit or the key is one letter, or say "First 50 results".
- [P3] The Lesson filters and the titles in the Lesson column have no test.
- [P3] `admin/src/components/audio-picker-modal.test.tsx`: the two tests start typing before the first blank search, 250 ms after the picker opens. A very slow machine can fail them.
- [P3] The picker's field still says "Search by name...", and it also searches the Kabiyè text and the tags.

Open, from the verifier:

- [P3] Audios list: a selected row stays selected when a new search hides it, and Approve then acts on it. The toolbar shows the count only. This is React-admin's normal behaviour, but the filters did not show before.
- [P3] "Select all" over more than one page, then Approve: refused with "Select these rows again before approving", and nothing is saved. Older than this branch.
- [P3] A search text of 3,000 characters gives HTTP 414.
- [P3] A number typed by hand in the address (`?filter={"q":5}`) should make the list fail. Read in the code, not run.
