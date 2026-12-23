# Review notes: fix/audio-private-review-bucket

Open findings of the admin review of 23 Dec 2026 (SHIP). Written by hand: Codex was at its weekly limit, so the Claude `reviewer` agent did the review (same vendor as the author). Tick a box when handled.

- [ ] [P2] `admin/src/data-provider.ts` (`writeAudio`, `deleteAudio`): when the public file is removed but the answer is lost, the row stays approved and the app cannot play it. The admin sees only a network error. Fix: run `republishAndRethrow` when `unpublishAudio` fails.
- [ ] [P2] `admin/src/data-provider.ts` (`deleteAudio`): when the row is deleted but the answer is lost, the private file stays in `audio-takes` and the message says "Not deleted". Fix: read the row again in the `catch`, and go on to `deleteTake` when it is gone.
- [ ] [P2] `admin/src/lib/audio-upload.ts` (`publishAudio`): an approved row with a public file and no private copy gets a false "not published yet" on each save. It cannot occur while the rollout starts from an empty `audios` table. Fix: on a 404, copy `audios` to `audio-takes` and treat success or 409 as published.
- [ ] [P3] `admin/src/resources/audios/audio-edit.tsx`: when another admin changes the status, the reset also clears the name, description and tags being typed.
- [ ] [P3] `admin/src/resources/audios/audio-edit.tsx`: after a `PublishError`, the reopened form can show the old name, description or tags from the cache.
- [ ] [P3] `admin/src/components/private-audio.tsx`: "Reload the page" is wrong advice when the browser cannot decode the format.
- [ ] [P3] `supabase/functions/upload-audio/index.ts`: a failed clean-up of the private file is not logged.
- [ ] [P3] Tests: the `PublishError` branch of the edit and create forms and the error states of `PrivateAudio` have none.
- [ ] [P3] `admin/AUDIO_SETUP.md`: step 1 says "nothing to push", but the live project needs the new migration. Line 42 must say that a file is removed on the Storage page, never with SQL on `storage.objects`.
