# Review notes: fix/admin-markdown-safe

Open findings from the last Codex review (2026-12-23 17:11, loop, SHIP). Written by codex-review after each review; `review-notes --write` rebuilds it
from ~/.local/state/ai-loop/findings.jsonl and `review-notes --recheck` checks them against the code. Tick a box when handled.

- [x] [P2] `admin/src/components/inputs/markdown-input.test.tsx:117` — [P2] NOT FIXED — [markdown-input.test.tsx:117]. The Tab test still checks event cancellation and text, not focus navigation. The earlier review requested deleting it. No new P0 or P1 findings. <!-- fe4ab8ccf750 -->

## Answers (23 Dec 2026)

- P0 of the first review (a `javascript:` link in the preview), fixed in `7972bce`. I had rejected it, because React 19.3.0 blocks these links. The owner refused the rejection: the protection must not depend on React alone.
- P2, rejected: the spec asks for this test ("Done means" 2), and it fails on the old code. The real focus order was checked in Chromium with key presses, 88 stops in each direction.
