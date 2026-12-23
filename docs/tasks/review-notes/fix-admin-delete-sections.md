# Review notes: fix/admin-delete-sections

Reviewer: OpenCode `gpt-6-luna` (fallback, Codex at its limit until 27 Dec 2026, 07:15), focus on stored data. Verdict on `6984790`, 23 Dec 2026: SHIP, first round. No findings.

Open, from the verifier. Both are older than this branch:

- [P3] Every confirmed delete in the admin: two clicks on Confirm within about 30 ms send two deletes. The row is deleted once, but the page can stay open with the error "Cannot coerce the result to a single JSON object". Two clicks 50 ms apart or more sent one delete in every run.
- [P3] `admin/src/data-provider.ts`, `delete`: a row that someone else already deleted gives the same raw text. One readable message for a 406 on a delete would cover both.
