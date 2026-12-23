# Review notes: fix/admin-markdown-safe

Open findings from the last Codex review (2026-12-23 15:34, loop, BLOCK). Written by codex-review after each review; `review-notes --write` rebuilds it
from ~/.local/state/ai-loop/findings.jsonl and `review-notes --recheck` checks them against the code. Tick a box when handled.

- [x] [P0] `admin/src/components/inputs/markdown-input.tsx:41` — [P0] Markdown links can still run JavaScript in the signed-in admin’s browser — [admin/src/components/inputs/markdown-input.tsx:41]. The preview passes URLs through unchanged, so `[open]` can execute when clicked. Add a safe-protocol allowlist and a regression test for `javascript:` links. <!-- 695228ffeb4f -->
- [x] [P2] `admin/src/components/inputs/markdown-input.test.tsx:87` — [P2] The Tab test checks event cancellation, not focus navigation — [markdown-input.test.tsx:87]. Synthetic dispatch does not verify that focus moves as promised. **Fix: delete it.** <!-- 9ad69594f1a0 -->

## Answers (23 Dec 2026)

- P0, rejected: the link does not run. `react-dom` 19.3.0 replaces every `javascript:` address with one that only throws an error (`sanitizeURL` in `react-dom-client.production.js`). Checked in Chromium on the production build with left and middle clicks: plain, mixed case, entity, autolink, reference and titled links. None ran.
- P2, rejected: the spec asks for this test ("Done means" 2), and it fails on the old code. The real focus order was checked in Chromium with key presses, 88 stops in each direction.
