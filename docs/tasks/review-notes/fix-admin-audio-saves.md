# Review notes: fix/admin-audio-saves

Open findings from the last Codex review (2026-12-23 15:34, loop, SHIP). Written by codex-review after each review; `review-notes --write` rebuilds it
from ~/.local/state/ai-loop/findings.jsonl and `review-notes --recheck` checks them against the code. Tick a box when handled.

- [ ] [P2] `admin/src/resources/audios/audio-edit.tsx:168` — [P2] [audio-edit.tsx:168-169]: A lost response can make the storage upload reject even if the file was stored. The UI then says “Nothing was saved,” and retrying can leave an orphaned file. Reconcile ambiguous upload failures or use an idempotent retry path, and reserve that message for confirmed failures. <!-- 7fc5db9c4c69 -->
