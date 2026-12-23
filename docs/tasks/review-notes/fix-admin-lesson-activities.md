# Review notes: fix/admin-lesson-activities

Open findings from the last Codex review (2026-12-23 15:37, loop, NEEDS WORK). Written by codex-review after each review; `review-notes --write` rebuilds it
from ~/.local/state/ai-loop/findings.jsonl and `review-notes --recheck` checks them against the code. Tick a box when handled.

- [ ] [P1] `admin/src/lib/multiple-choice.ts:54` — [P1] [`multiple-choice.ts:54-58`] accepts an activity with only French options, such as `{ options: { fr: ['un', 'deux'] }, correct_answer: { fr: 'deux' } }`. English learners see no options because the validator skips an empty displayed list. Reject activities when either supported language has no options after applying the app’s fallback rules, and add a regression test. <!-- 1597abfaeeda -->
