# SPEC: admin-audio-saves

Repo: kabiye-en-poche. Closes B8, B12, B13 and R8 (`K-B8.md` rows 3 and 17, `K-B9.md` row 6, `K-G4` 6 and 7).

Line numbers are those of the branch `fix/audio-private-review-bucket`, on which this work builds.

## The faults

- **B8.** `audio-create.tsx:61-97` trims the recording and checks the approval before `setUploading(true)`. A second click in that time starts a second upload. Result: two rows and two files.
- **B12.** `audio-edit.tsx:149-171` uploads the new file before `setSaving(true)` and outside the `try` (line 179). A refused 50 MB file or a lost connection shows nothing at all. "Uploading" does not show either.
- **B13.** With "Trim silence" off, three places name the file `.webm` whatever it holds: `audio-create.tsx:74`, `audio-edit.tsx:165`, `audio-picker-modal.tsx:115`. Safari records MP4. Safari refuses MP4 bytes in a file named `.webm`.
- **R8.** Enter in the picker's fields and in the dictionary search (`lexeme-lookup.tsx:53`) submits the form around them, so the page is saved.

## What changes

### `admin/src/lib/audio-upload.ts`

- `export const MAX_AUDIO_BYTES = 10 * 1024 * 1024`, the limit of `supabase/functions/upload-audio/index.ts:56`.
- `export function assertAudioSize(blob: Blob)`: throws `The file is too large: <n> MB. The limit is 10 MB. Nothing was saved.` `<n>` has one decimal.
- `export function recordingFileName(name: string, blob: Blob)`: returns `` `${base || `audio-${Date.now()}`}.${getExtension(blob, '')}` ``. `base` is the trimmed name without a known audio extension at its end, so `take.wav` with MP4 bytes gives `take.m4a` and not `take.wav.m4a`. `getExtension` with an empty name reads the MIME type: `audio/mp4` gives `m4a`, `audio/webm;codecs=opus` gives `webm`, `audio/wav` gives `wav`.
- `getExtension` itself does not change. Its tests state that the file name wins on purpose.

The upload function does not change either. It trusts a known extension in the file name, and the admin now sends the right one. So no function deploy is needed for this spec.

### `admin/src/resources/audios/audio-create.tsx`

- A `useRef(false)` flag `submitting`, tested and set on the first lines of `handleSubmit`, before the first `await`. State alone is not enough: two clicks in one render both read the old value.
- `setUploading(true)` right after it. All the rest of `handleSubmit` goes inside the `try`, with trim, tag check and `checkApproval`. The `finally` clears both when the page stays. After an upload both stay set, because the page leaves and a click before the list shows would upload again.
- `assertAudioSize` on the final blob, after the trim, before the upload.
- `recordingFileName` for both record branches.

### `admin/src/resources/audios/audio-edit.tsx`

- The same `submitting` ref. `setSaving(true)` and the `try` move above the tag check. Every path that stays on the page sets `saving` and the ref back to false: a warning, a refused size, a failed upload, a failed update.
- Keep the comment and the behaviour of lines 193-195: after a success `saving` stays true, because the page leaves.
- `assertAudioSize` on the final blob, before `uploadAudioToStorage`.
- `recordingFileName` for the record branch. Line 170 strips the extension from the name: extend its pattern to `webm|wav|m4a|mp3|ogg`.
- A failed upload shows an error notification `Nothing was saved. <message>`. The form keeps the file, so the editor can try again.

### `admin/src/components/audio-picker-modal.tsx`

- The same ref in `handleUpload`, `assertAudioSize` and `recordingFileName`.
- On the modal's outer `div`: an `onKeyDown` that calls `preventDefault()` when the key is Enter and the target is an `<input>`. That covers the search, name and tags fields. The search field still runs `fetchAudios()`. A `<textarea>` and the buttons keep Enter.

### `admin/src/resources/audios/lexeme-lookup.tsx`

- `onKeyDown` on the search field: Enter calls `preventDefault()`. It chooses nothing.

## Edge cases

- A refused approval still uploads nothing (comment at `audio-edit.tsx:139`): keep `checkApproval` before the upload.
- A recording made in Chrome stays `.webm`, a trimmed one stays `.wav`.
- When the upload works and the row update fails, the new private file stays without a row, as today. Do not delete it there: the answer can be lost while the row was saved, and then the file is the recording.
- Files already stored as `.webm` with MP4 inside are not repaired here. The handoff gives the owner a query to count them.

`admin/AGENTS.md` lines 1 and 2 apply: audio writes keep going through the data provider, and `previousData` stays `opened ?? record`.

## Who can read what

No table, column, policy, view or function changes. Files go to the private bucket `audio-takes`, as on the base branch.

## Done means

1. Regression tests, each failing on the base branch, in `audio-review-ui.test.tsx` (copy its `renderAdmin`, `click` and `type` helpers) or in a new `audio-saves.test.tsx` beside it, and in `audio-upload.test.ts`:
   - B8: two clicks on Create with `checkApproval` still pending call `uploadAudio` once.
   - B12: on the edit page, `uploadAudioToStorage` rejects, and the page shows "Nothing was saved". A second click on Save uploads again and saves, so the flag was cleared. An 11 MB file is refused without a call to storage.
   - B13: `recordingFileName('keɖe', new Blob([], { type: 'audio/mp4' }))` gives `keɖe.m4a`, `take.wav` with the same blob gives `take.m4a`. With trim off and an `audio/mp4` recording, each of the three pages (create, edit, picker) passes a file name that ends in `.m4a` to its upload function.
   - R8: a dispatched Enter keydown in the picker's search field and in the dictionary search has `defaultPrevented` true. jsdom does not submit a form on Enter, so test the event and not the submit.
2. By hand in Playwright's Chromium on a local stack: a double click on Create with status Approved makes one row and one storage path. That path has one object in `audio-takes` and its public copy in `audios`, and no other new object exists. Enter in the picker's search does not save the section.
3. By hand in Playwright's WebKit: an untrimmed recording from the create page and one from "Record new" on the edit page are stored as `.m4a`, and the show page plays both.
4. `pnpm --filter admin test`, `check-types` and `build` pass.
