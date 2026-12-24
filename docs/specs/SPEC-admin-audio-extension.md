# SPEC: admin-audio-extension

Repo: kabiye-en-poche. Closes the open point of `admin-audio-saves` (its run notes, last lines): an uploaded `.m4a` file can be stored as `.webm`.

Line numbers are those of `fix/admin-audio-saves` at `14f27d4`, on which this work builds.

## The fault

The admin and the `upload-audio` function choose the extension of the stored file from two things: the typed name, then the type that the browser reports. Neither says what the file holds.

- `getExtension` (`audio-upload.ts:120`) and `getExtensionFromFilename` (`validation.ts:32`) let a known extension in the typed name win. `keɖe.webm` gives `.webm` for any file.
- Both lists of types know `audio/mp4` and not `audio/x-m4a`. Chromium, WebKit and Firefox all report `audio/x-m4a` for an `.m4a` file. An unknown type falls back to `.webm`.

Seen on 23 Dec 2026 with the code of `14f27d4`, through the real forms with a fake network, and a file `clip.m4a` of type `audio/x-m4a`:

| Page | Name in the form | Stored as |
|---|---|---|
| Create, "Upload file" | `keɖe` | `.webm` |
| Create, "Upload file" | `keɖe.webm` | `.webm` |
| Create, "Upload file" | empty (the name of the file is used) | `.m4a` |
| Edit, "Upload new" | `keɖe`, filled in by the page | `.webm` |
| Edit, "Upload new" | `keɖe.webm` | `.webm` |

The edit page fills in the name, so "Upload new" with an `.m4a` file goes wrong with no typing at all.

What the wrong extension does, same day, with files served under each name and type:

- WebKit refuses an MP4 file named `.webm`: a WebKit recording, or an `.m4a` made by `ffmpeg`. The same bytes named `.m4a` play. Corrected after the build: an `.m4a` made by `afconvert` plays under both names, so it proves nothing in a check. So the show page, the edit page and the picker cannot play the recording in Safari.
- Chromium and Firefox play it.
- Apple's own player (AVFoundation on macOS) plays it when the type sent with the file is `audio/x-m4a` or `audio/mp4`, as here. The app on an iPhone was not tested.

A second fault with the same cause: all three browsers report `video/webm` for a `.webm` file, and Firefox reports `application/ogg` for an `.ogg` file. The buckets accept `audio/*` only, and answer 415. So no `.webm` file can be uploaded today, an old Safari recording included.

## What changes

### `admin/src/lib/audio-upload.ts`

A new function, not exported, reads the first 12 bytes (`blob.slice(0, 12).arrayBuffer()`) and returns the extension and the type:

| First bytes | Extension | Type |
|---|---|---|
| `1A 45 DF A3` | `webm` | `audio/webm` |
| `ftyp` at byte 4 | `m4a` | `audio/mp4` |
| `RIFF`, and `WAVE` at byte 8 | `wav` | `audio/wav` |
| `OggS` | `ogg` | `audio/ogg` |
| `ID3`, or an MPEG frame: byte 0 is `FF`, `(byte 1 & E0)` is `E0`, `(byte 1 & 06)` is `02` | `mp3` | `audio/mpeg` |

The last test on byte 1 means Layer III. It keeps out raw AAC (`FF F1`, `FF F9`) and UTF-16 text (`FF FE`).

Anything else throws `This file type is not supported. Use an M4A, MP3, WAV, WebM or OGG file.` Nothing is uploaded and no row is written.

Question 1, for the owner: refuse such files, yes or no? Answer (23 Dec 2026): yes. The function does not know their extensions, so it would store them as `.webm` again. To accept FLAC or AAC, the function must change and be deployed too.

- `uploadAudio`: after the session check, read the format. Send the file as `new Blob([file], { type })` under the file name `audio.<extension>`. The field `name` stays `metadata.name || 'Untitled'`, so the title of the recording does not change.
- `uploadAudioToStorage(blob)`: the parameter `fileName` goes. Read the format, use its extension for the path, upload `new Blob([blob], { type })`, and return that type as `mimeType`. The new Blob is needed: for a Blob, `storage-js` sends the Blob's own type and ignores `contentType`.
- `getExtension(blob)`: the parameter `fileName` and the branch that reads it go. `recordingFileName` is its only caller left, and always passed an empty name. The rest of the function stays. Its comment says "trust the filename": correct it.

### `admin/src/resources/audios/audio-edit.tsx`

Line 168 calls `uploadAudioToStorage(newBlob)`.

### The file field of `audio-create.tsx` and `audio-edit.tsx`

`accept="audio/*"` becomes `accept="audio/*,.webm,.ogg"`. The browsers do not count these two as audio, so the file window can hide them.

`audio-picker-modal.tsx` does not change.

### Not changed

`supabase/functions/upload-audio` trusts a known extension in the file name and stores the type it receives. The admin now sends both right. So no function deploy and no migration.

## Edge cases

- The title keeps what the editor typed. A recording titled `keɖe.webm` can now have a file that ends in `.m4a`. Only `storage_path` decides how it plays.
- An old Safari recording, `.webm` outside and MP4 inside, can be uploaded again: it is stored as `.m4a`.
- Firefox gives its recordings no type, and they hold Ogg. They are now stored as `.ogg` with type `audio/ogg`. The title still ends in `.webm`, from `recordingFileName`.
- The stored type is always one of the five above: `audio/webm;codecs=opus` becomes `audio/webm`, and `audio/x-m4a` becomes `audio/mp4`. Only the show page reads it.
- FLAC, raw AAC, AIFF, CAF, AMR and MP2 files could be stored under a wrong extension. They are now refused.
- A raw AAC or FLAC file that starts with an `ID3` tag passes as `.mp3`. This is rare and accepted.
- An empty file, or one shorter than its signature, is refused.
- An MP3 file that starts with neither signature is refused. The editor converts it.
- An MP4 video or a 3GP file has `ftyp` too, and is stored as `.m4a`. The file field asks for audio only, as today.
- The size check stays first, in the pages. The approval check stays before any upload.
- On the edit page the refusal reads `Nothing was saved. This file type is not supported. …`, and the form keeps its fields. The create page shows the message alone.

`admin/AGENTS.md`: lines 1 and 2 hold with no change, because no write path of the data provider changes. Line 3: add no jsdom dependency.

## Files already stored

They are left alone. This spec renames, rewrites and deletes nothing.

A rename is not a small step. The path is the name of the file in two buckets, `audio-takes` has no update rule on purpose, and lessons keep the public address of a recording in their content.

To count them, run this in the SQL editor of the hosted project. It only reads.

```sql
with files as (
  select status, source,
         lower(substring(storage_path from '\.([^.]+)$')) as stored_as,
         lower(coalesce(mime_type, '')) as type
  from public.audios
), checked as (
  select *, case
    when type like '%webm%' then 'webm'
    when type like '%wav%' then 'wav'
    when type like '%mpeg%' or type = 'audio/mp3' then 'mp3'
    when type like '%mp4%' or type like '%m4a%' then 'm4a'
    when type like '%ogg%' then 'ogg'
    else 'not supported'
  end as should_be
  from files
)
select stored_as, type, should_be,
       (status = 'approved' and source = 'native') as in_the_app,
       count(*)
from checked
where stored_as is distinct from should_be
  and not (stored_as = 'oga' and should_be = 'ogg')
group by 1, 2, 3, 4
order by 5 desc;
```

How to read it:

- `stored_as` `webm` with `should_be` `m4a`: the fault of this spec, and the Safari recordings from before section 2. Safari cannot play them.
- `should_be` `not supported`: a FLAC or AAC file, for example.
- Any other pair, `webm` with `mp3` for example: a wrong extension too. Listen to it.
- An empty `type`: unknown.
- `type` `audio/webm` with another `stored_as`: not sure. `audio/webm` is also what is written when the browser gave no type. Listen to these.
- No line: the extension and the type agree on every row. The query does not read the files, so it cannot see a type that was wrong from the start. One such case is known: an untrimmed Firefox recording holds Ogg, and was written as `.webm` with type `audio/webm`. WebKit refuses it.

The query of section 2 looks for `mp4` only, and misses `audio/x-m4a`. This one covers both.

To repair one after the merge:

1. Note the lessons and letters that use its address.
2. Keep a copy of the file.
3. Open the recording in the admin, choose "Upload new" or "Record new", and save. The old address stops working at that moment, so the recording is silent in the app.
4. Approve it. Then pick it again in the lessons and letters of step 1.

## Who can read what

No table, column, policy, view or function changes. Files go to the private bucket `audio-takes`, as on the base branch.

## Done means

1. Regression tests in `admin/src/lib/audio-upload.test.ts`, with real first bytes. The storage mock records what `upload` receives. The first two fail on `14f27d4`. For that proof, pass the old second argument (`'keɖe'`, then `'keɖe.webm'`) to `uploadAudioToStorage`: the failure must show a path that ends in `.webm`, not a TypeError.
   - `uploadAudioToStorage`: MP4 bytes with type `audio/x-m4a`, and MP4 bytes with type `video/webm`, both give a path that ends in `.m4a`, an uploaded Blob of type `audio/mp4`, and `mimeType` `audio/mp4`.
   - `uploadAudio`: MP4 bytes of type `audio/x-m4a` with the name `keɖe`, then `keɖe.webm`. The form holds a file named `audio.m4a` of type `audio/mp4`, and `name` is the typed name.
   - One case for each line of the table of first bytes, both forms of MP3 included.
   - FLAC (`fLaC`), raw AAC (`FF F1`), UTF-16 text (`FF FE`) and an empty Blob are refused by both functions, with no call to `fetch` or `upload`.
2. Tests that change, because they state the old rule: in `audio-upload.test.ts` the `getExtension` cases that read a file name go, the others drop their second argument, and the `uploadAudio` cases that expect an answer from the server send WAV bytes. In `audio-saves.test.tsx` the case "on the edit page" of "an untrimmed MP4 recording is named .m4a" stays, but the page no longer passes a name: assert that it passes the recorded Blob, and that the update sends the name `keɖe`.
3. The owner's intent, by hand on a local Supabase stack of your own, in Playwright's Chromium and WebKit, with the real function. The shared stack `kabiye-audit` has no `audio-takes` bucket: never change, stop or reset it. Give your stack its own project id and ports, build it as `/Users/mrk/devs/_audits/2026-12-22/kabiye-en-poche/RUNBOOK.md` says, and add `supabase/migrations/20261223120000_audio_private_review_bucket.sql` from the branch `fix/audio-private-review-bucket` of `/Users/mrk/devs/kbp/kbp-content`. Stop only that stack afterwards.
   - Upload an ordinary `.m4a` on the create page with the title `keɖe`, then with `keɖe.webm`. Replace a recording with it from "Upload new" and touch no field. Each is stored as `.m4a`, and the show page plays it in WebKit.
   - Take a WebKit recording, name the file `old.webm`, and upload it. A script skips the file window, so also read the `accept` value on both pages. The file is stored as `.m4a` and the show page plays it in WebKit.
   - Approve one. Its public address answers 200 with type `audio/mp4`.
   - Upload a FLAC file on both pages. The message shows, and there is no new row and no new file.
4. `pnpm --filter admin test`, `check-types` and `build` pass. Lint cannot run with TypeScript 7.
5. A trial merge with the last branch of the admin chain that has commits (handoff, "Order": sections 3, 6, 7, 8, 9), using `git merge -Xignore-space-change`, has no conflict. Afterwards `audio-create.tsx` and `audio-edit.tsx` both hold `accept="audio/*,.webm,.ogg"` and the wrapper of section 3 (`<div ref={fields}>`), and the admin tests pass. Do it in a detached worktree and remove it. (Changed by the owner on 23 Dec 2026: a plain merge conflicts in these two files, because the wrapper indents the forms by one more level.)
   - Result (23 Dec 2026): met, with section 9 at `5c83b39`. 175 admin tests, `check-types` and `build` pass. The two `accept` lines need 2 more spaces by hand.
