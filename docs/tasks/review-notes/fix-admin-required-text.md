# Review notes: fix/admin-required-text

Reviewer: Claude `reviewer` agent, the same vendor as the author. Codex at its limit until 27 Dec 2026, 07:15. OpenCode not used, by the owner's rule "Review lanes". Verdict on `1e7b985`, 23 Dec 2026: SHIP, first round. No P0, P1 or P2.

Open:

- [P3] `admin/src/resources/lesson-activities/lesson-activity-edit.test.tsx`, last statements: the test only says that a text is absent, so it also passes when the activity fields disappear. Fix: assert that "Activity Data" is there, then Save and expect one `update`.
- [P3] `admin/src/lib/required-text.ts:3`: a name that holds only a zero-width character (U+200B) is accepted, because `trim()` keeps it. The spec names only `trim()`.
