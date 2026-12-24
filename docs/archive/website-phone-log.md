# Run notes: website-phone

Spec: `docs/archive/SPEC-website-phone.md`

- 2026-12-24, build: all six faults were still in the base, and all six are fixed. `check:phone` fails 6 of 6 on the base (11 s) and passes 6 of 6 on the branch (17 s), in Chromium at 375, 768 and 1280 px, in French and English.
- 2026-12-24, font sizes at the default text size, base against branch: no difference except in the elements this spec adds or rewrites.
- 2026-12-24, no sideways scroll from 320 to 1600 px at four text sizes, in both languages.
- 2026-12-24, on wide screens too, a link to a section now stops 80 px lower, under the sticky header (`scroll-padding-top`).
- 2026-12-24, screenshots at 375 px in both languages, at normal and 200 % text, looked at by the loop session.
- 2026-12-24, verify step skipped by the batch rule: the checks named in the spec stand in for it.
- 2026-12-24, diff review of `56d871a`: SHIP in the first round, by the Claude `reviewer` agent. Two P2 and four P3 open in `review-notes/fix-website-phone.md`. No code change after it.
- 2026-12-24, gates run again by the loop session on the same code: types, build, `check-duplicates` and `check:phone` pass. Lint did not run (TypeScript 7).
