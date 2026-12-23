# Review notes: fix/audio-private-review-bucket

Last review: 23 Dec 2026, `opencode-go/gpt-6-luna` (second vendor), SHIP after one fix round (`deafd4f4`). The P1 and the two P2 of the first round are fixed. Its request to delete the test "can be saved again from the edit form" was declined: that test failed on the code before `e4c763b`.

Still open, from the Claude review of 23 Dec 2026 and from the fix round. `codex-review` rewrites this file after each review: put these lines back when it does. Tick a box when handled.

- [ ] [P3] `admin/src/resources/audios/audio-edit.tsx`: when another admin changes the status, the reset also clears the name, description and tags being typed.
- [ ] [P3] `admin/src/resources/audios/audio-edit.tsx`: after a `PublishError`, the reopened form can show the old name, description or tags from the cache.
- [ ] [P3] `admin/src/components/private-audio.tsx`: "Reload the page" is wrong advice when the browser cannot decode the format.
- [ ] [P3] `supabase/functions/upload-audio/index.ts`: a failed clean-up of the private file is not logged.
- [ ] [P3] Tests: the `PublishError` branch of the edit and create forms and the error states of `PrivateAudio` have none.
- [ ] [P3] `admin/AUDIO_SETUP.md`: step 1 says "nothing to push", but the live project needs the new migration. Line 42 must say that a file is removed on the Storage page, never with SQL on `storage.objects`.
- [ ] [P3] `admin/src/data-provider.ts` (`unpublishStored`): when both the removal of the public copy and the publication after it fail, the message can say "not published yet" although the public file is still there.
- [ ] [P3] `admin/src/data-provider.ts` (`isDeleted`): an admin who loses the ADMIN role or the session during a delete sees no row, so the delete can be reported as done. No recording is lost, because the same policies block the removal of the file. By reading only, not tested.
- [ ] [P3] Tests: "the row delete fails, then the second read fails too" has none. The code keeps the private file.
