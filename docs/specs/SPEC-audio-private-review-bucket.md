# SPEC: unapproved recordings stay private

Status: approved by the owner, 23 Dec 2026. Source: audit of 22 Dec 2026, `K-B6.md` row 8 (K1-1, critical). It replaces `docs/tasks/audio-bucket-private.md` (option 2 of that note).

## Why

Logged out, with the public key of the app, anyone can list the storage bucket `audios` and download every recording in it. That includes recordings that wait for review and recordings that an admin rejected. The `audios` table hides those rows, but the bucket does not know about the table.

Checked on 23 Dec 2026:

- The fault is on today's base. The rule is `audios_storage_public_select` in `kbp-content/supabase/migrations/20261102120000_captured_security.sql:298-299`. The upload code is `supabase/functions/upload-audio/index.ts` and `admin/src/lib/audio-upload.ts`.
- It was reproduced on a local stack with the rules of `kbp-content` `origin/main` (`43b23f71`): anon lists 3 of 3 files and downloads the pending one and the rejected one with no key.
- The live state was last read on 2 Nov 2026: 1 file in the bucket, with no `audios` row. So no volunteer's voice was exposed on that day. The live project was not read for this spec.

## What the shipped app needs

`mobile/src/hooks/use-audio-index.ts:22-44` reads the approved native rows of `audios`, then builds each address with `supabase.storage.from('audios').getPublicUrl(row.storage_path)`. The result is `<project>/storage/v1/object/public/audios/<storage_path>`. The app never lists the bucket and never signs an address. A lesson in progress also keeps these addresses on the phone (`lesson-audio:v1:<lessonId>`).

So the bucket `audios` stays public, under the same name, and an approved file stays at the same path. **No mobile change, no app release and no minimum-version gate.** A private `audios` bucket would silence every installed app.

## Design

Two buckets:

- `audio-takes` (new, private): every recording is uploaded here and stays here until an admin deletes it. The name comes from the parked `kbp-content/docs/specs/SPEC-audio-volunteers.md`, which plans the same bucket.
- `audios` (exists, public): holds a copy of the approved native recordings only, at the same `storage_path`.

"Playable" below means `status = 'approved' and source = 'native'`, the condition of the policy `audios_public_select_playable`.

### Who can read what

| Recording | Logged out | Any signed-in user | ADMIN |
|---|---|---|---|
| Playable: file | by its address in `audios` | same | yes, both buckets |
| Pending, rejected or synthetic (TTS): file | no | no | yes, through a signed address of 1 hour |
| List of the files in `audios` | no | no | yes |
| List of the files in `audio-takes` | no | no | yes |
| `audios` table | playable rows, every column (no change) | same | every row (no change) |

Writes: only ADMIN uploads to or deletes from either bucket. Nobody overwrites a file in either bucket through the API. The service role bypasses the policies, as today, but not the two triggers.

No table or column is added. The copy in `audios` holds only what the app plays.

### 1. Migration (`kbp-content/supabase/migrations/<timestamp>_audio_private_review_bucket.sql`)

This SQL was applied and exercised on a local stack on 23 Dec 2026. Every statement can run twice.

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('audio-takes', 'audio-takes', false, 10485760, array['audio/*'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

-- audio-takes: ADMIN reads, uploads and deletes. No update policy: a path is never overwritten.
drop policy if exists "audio_takes_admin_select" on storage.objects;
create policy "audio_takes_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'audio-takes' and (select get_my_claim('user_role') = '"ADMIN"'::jsonb));
drop policy if exists "audio_takes_admin_upload" on storage.objects;
create policy "audio_takes_admin_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'audio-takes' and (select get_my_claim('user_role') = '"ADMIN"'::jsonb));
drop policy if exists "audio_takes_admin_delete" on storage.objects;
create policy "audio_takes_admin_delete" on storage.objects for delete to authenticated
  using (bucket_id = 'audio-takes' and (select get_my_claim('user_role') = '"ADMIN"'::jsonb));

-- audios: a public bucket serves a file by its address with no policy. A select policy only
-- opens the list and the signed-in endpoints, so it is for ADMIN (delete needs it too).
drop policy if exists "audios_storage_public_select" on storage.objects;
drop policy if exists "audios_storage_admin_update" on storage.objects;
drop policy if exists "audios_storage_admin_select" on storage.objects;
create policy "audios_storage_admin_select" on storage.objects for select to authenticated
  using (bucket_id = 'audios' and (select get_my_claim('user_role') = '"ADMIN"'::jsonb));

-- Only the file of an approved native recording may become public.
-- objects.name must stay qualified: a bare "name" is audios.name, the title of the recording.
drop policy if exists "audios_storage_admin_upload" on storage.objects;
create policy "audios_storage_admin_upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'audios' and (select get_my_claim('user_role') = '"ADMIN"'::jsonb)
    and exists (select 1 from public.audios a
                where a.storage_path = objects.name
                  and a.status = 'approved' and a.source = 'native'));

-- A recording cannot stop being playable, change its file or be deleted while its public copy exists.
create or replace function public.keep_unapproved_audio_private() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if old.status = 'approved' and old.source = 'native'
     and (tg_op = 'DELETE' or new.status <> 'approved' or new.source <> 'native'
          or new.storage_path <> old.storage_path)
     and exists (select 1 from storage.objects o
                 where o.bucket_id = 'audios' and o.name = old.storage_path)
  then
    raise exception 'Remove % from the public audios bucket first', old.storage_path;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  return new;
end $$;
revoke execute on function public.keep_unapproved_audio_private() from public, anon, authenticated;

drop trigger if exists audios_keep_unapproved_private on public.audios;
create trigger audios_keep_unapproved_private before update or delete on public.audios
  for each row execute function public.keep_unapproved_audio_private();

-- The same rule at the moment the file is registered. The storage server checks the policy
-- first and registers the file later, so a rejection could slip in between. The row lock
-- makes a rejection and a publication wait for each other.
create or replace function public.require_playable_public_audio() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform 1 from public.audios a
   where a.storage_path = new.name and a.status = 'approved' and a.source = 'native'
   for share;
  if not found then
    raise exception 'Only an approved native recording can be in the public audios bucket'
      using errcode = '42501';
  end if;
  return new;
end $$;
revoke execute on function public.require_playable_public_audio() from public, anon, authenticated;

-- "create or replace", never "drop trigger": postgres does not own storage.objects.
create or replace trigger audios_public_copy_is_playable before insert or update on storage.objects
  for each row when (new.bucket_id = 'audios') execute function public.require_playable_public_audio();
```

**The trigger on `storage.objects`.** Supabase advises against changes to the `storage` schema, because a later update of theirs could clash with them (<https://supabase.com/docs/guides/storage/schema/design>). This trigger is the one exception here. It fires for the bucket `audios` only. Without it, a rejected file can stay public when one admin rejects during another admin's copy and the browser then closes. The upload policy holds the same condition on purpose: it still stands if the trigger is ever lost. The way back is `drop function public.require_playable_public_audio() cascade;`. The trigger also applies to the service role and the dashboard: they too can put only an approved file in `audios`.

Both functions are `security definer`, so that each sees the other table whoever runs the write. They give the caller nothing but the path of a row the caller can already change. They cannot be called through the API: they are trigger functions and EXECUTE is revoked.

In the header of `20261102120000_captured_security.sql`, change comments only: next to "SAFE TO REPLAY", say that a replay of that file alone opens the list of `audios` again, so this migration must run after it.

### 2. Upload function (`supabase/functions/upload-audio/index.ts`)

- Upload to `audio-takes`, and remove from `audio-takes` when the row insert fails.
- Return `id`, `storage_path`, `name`, `created_at`. Drop `url`: no caller reads it, and a pending file has no public address.

### 3. Admin (`admin/src`)

`lib/audio-upload.ts`:

- `uploadAudioToStorage` uploads to `audio-takes`. `UploadAudioResult` loses `url`.
- `signedTakeUrl(path)`: `createSignedUrl(path, 3600)` on `audio-takes`.
- `publishAudio(path)`: `supabase.storage.from('audio-takes').copy(path, path, { destinationBucket: 'audios' })`. "The resource already exists" (`statusCode` 409) counts as success, because a path is never overwritten.
- `unpublishAudio(path)`: copy the file from `audios` to `audio-takes` at the same path, then remove it from `audios`. The copy keeps a recording whose only file is public. For the copy, "already exists" (`statusCode` 409, the normal case) is success. "Not found" (`statusCode` 404) means that there is no public file, so go on. Any other error stops here, and nothing is removed. For the removal, an absent file is success (the API answers 200 and an empty list).
- `deleteTake(path)`: remove from `audio-takes`. It replaces `deleteAudioFromStorage`.
- `getAudioPublicUrl` stays, for playable recordings only.

`lib/audio-review.ts`: add `isPlayable(row)`. `data-provider.ts` uses it.

`data-provider.ts`, in `writeAudio`, which every update path uses. It now gets the stored row. The order always fails on the private side:

1. When the stored row is playable, and the next row is not playable or has another `storage_path`: `unpublishAudio(stored.storage_path)`. On an error, stop. Nothing is saved.
2. Run the conditional UPDATE, as today.
3. When step 2 fails: call `publishIfPlayable(id)`, then rethrow the error of step 2. Do this even when step 1 removed nothing, because an UPDATE can be saved although its answer was lost. Add the `PublishError` text to the error only when `publishIfPlayable` throws `PublishError`.
4. When the saved row is playable: call `publishIfPlayable(id)`. The text of its `PublishError` is: `Approved, but the file is not published yet, so the app cannot play it. Open the recording and save it again.`

`publishIfPlayable(id)` reads the row and, when it is playable, calls `publishAudio`. The database refuses the copy when another admin rejects, changes or deletes the recording meanwhile. So when the copy fails, read the row again. When the row is gone, or is no longer playable at that path, throw the message `CHANGED_SINCE_OPENED`. When the row is still playable, or when a read fails, throw `PublishError`.

Other paths in `data-provider.ts`:

- `update` with no changed field returns early today. When the stored row is playable, call `publishIfPlayable` first. This is the "save it again" of the message.
- `create`: when the created row is playable, call `publishIfPlayable`.
- `delete`: read the stored row with `storedAudios`, not `previousData`. When it is playable, `unpublishAudio`. Then delete the row. Then `deleteTake`. When the row delete fails, call `publishIfPlayable(id)` and rethrow: the recording is complete again. When `deleteTake` fails, the row is gone, so throw `Deleted, but the private file <path> is still in the audio-takes bucket. Remove it in the Supabase dashboard.`
- `deleteMany`: the same steps for one row at a time. It stops at the first failure and names the deleted and the remaining recordings, as `updateMany` does. Today it removes every file first and ignores a failed read of the paths.

Screens:

- New `components/private-audio.tsx`: `<PrivateAudio path>` asks for the signed address and renders `<audio controls>`, or a short error line.
- `resources/audios/audio-edit.tsx` and `audio-show.tsx` play through `<PrivateAudio>`. The show page keeps its public link only when `isPlayable(record)`.
- `audio-edit.tsx`: on a `PublishError`, show the message and go to the list, because the row is saved. After a file is replaced, `deleteTake` removes the old private file.
- `audio-create.tsx`: on a `PublishError`, show that message as it is, without "review fields were not saved".
- `audio-review-actions.tsx`: call `refresh()` after a failure too.
- `components/audio-picker-modal.tsx`: no change. It lists playable recordings only, and their public address is what a lesson must store.

### 4. Docs (`kabiye-en-poche` unless named)

- `admin/AUDIO_SETUP.md`: overview line "public `audios` bucket", step 2 (both buckets, the new policies, the order "remove the public copy, then reject") and "Flow".
- `docs/tasks/audio-bucket-private.md`: move to `docs/archive/` with a line in `docs/archive/README.md` (replaced by this spec). Fix the link in `admin/AUDIO_SETUP.md:31`.
- `kbp-content/docs/specs/SPEC-audio-volunteers.md`, "Storage and delivery format": one line, `audio-takes` now exists, and a file reaches `audios` only for a playable row. Its publish job must therefore set `storage_path` and `approved` before it uploads the public file.

## Edge cases

- **Approve, then the copy fails.** The row is approved, no public file exists, the app shows a play button that fails. The admin gets the `PublishError` text, and saving again publishes.
- **Reject, then the UPDATE fails** (another admin changed the row). Step 3 puts the public copy back when the row is still playable.
- **A playable row with no private file** (a recording older than `audio-takes`). `unpublishAudio` copies the public file to `audio-takes` before it removes it. So a rejection or a failed row delete does not lose the recording.
- **Two admins, one approves and one rejects at the same instant.** One of the two waits for the other, then is refused. Either the recording is approved and public, or it is rejected and private. Checked on 23 Dec 2026: with the rejection held open during the copy, the copy got 403. In 40 races over HTTP, no rejected file was public.
- **A delete fails half-way.** The private file goes last, so a row never stays without its recording.
- **Replace the file of an approved recording.** The old public copy goes first, the row becomes pending with the new path, then the old private file is deleted.
- **Bulk approve that stops half-way.** Each row is published right after its own write, so the message "Saved … Not saved …" stays true.
- **Approved, then rejected.** The file leaves the bucket at once. A copy in the storage CDN or on a phone can live until its cache time ends (1 hour, the default of the upload client). A recording that was never approved is never in that cache.
- **A row deleted in the SQL editor while its public copy exists** is refused with the trigger's message. The live trigger `on_audios_delete_storage`, which is in no file, then finds no public file to delete, as it does today after a delete in the admin. It does not know `audio-takes`, so an SQL delete leaves the private file. That file stays readable by ADMIN only.
- **An admin pastes the address of a pending file into a lesson.** A pending file has no public address any more.

## Existing recordings

The builder does not touch the live project. The owner runs `audio-owner-check.sql` (next to this draft, kept in the owner's audit folder) before the migration.

- No row in `audios`: nothing to move. The owner deletes the leftover file in the dashboard.
- One or more rows: stop the rollout. Each file must first be copied to `audio-takes`, and each file that is not playable must be removed from `audios`. That is a short follow-up script, written only if it is needed.

## Rollout (owner, in this order)

1. Gate: run `audio-owner-check.sql`. Apply the migration only when no file has `may_stay_public = false`.
   - A file with no row in `audios`: delete it on the Storage page, never with SQL. Then run the check again.
   - One or more rows in `audios`: stop, and follow "Existing recordings" above.
   - Upload nothing after the last check. The migration does not touch files that are already in `audios`: an unapproved one stays public at its address.
2. Apply the migration in the SQL editor. Never `supabase db push`. From here the list is closed. Uploads and approvals from the old admin fail or stay unpublished until step 4.
3. Deploy `upload-audio` with `--no-verify-jwt` (`admin/AUDIO_SETUP.md`, step 3).
4. Merge the admin change. A push to `develop` deploys staging, and a push to `main` deploys production. Do not approve a recording before the production admin is out.

## Out of scope

- `anon` reads every column of an approved row, `qc_report` included (`K-B6.md`, "Found on the way").
- A failed upload in the edit form shows nothing (K2-31). WebM and Ogg on iPhone (K2-32).
- The access token in the git history. The owner revokes it.

## Files to touch

| Repo | Path | Change |
|---|---|---|
| kbp-content | `supabase/migrations/<timestamp>_audio_private_review_bucket.sql` | new, section 1 |
| kbp-content | `supabase/migrations/20261102120000_captured_security.sql` | header comment only |
| kbp-content | `tests/supabase/test_audio_buckets_rest.py` | new, Done means 1 to 3 |
| kbp-content | `docs/specs/SPEC-audio-volunteers.md` | one line |
| kabiye-en-poche | `supabase/functions/upload-audio/index.ts` | section 2 |
| kabiye-en-poche | `admin/src/lib/audio-upload.ts`, `admin/src/lib/audio-review.ts`, `admin/src/data-provider.ts` | section 3 |
| kabiye-en-poche | `admin/src/components/private-audio.tsx` | new |
| kabiye-en-poche | `admin/src/resources/audios/audio-edit.tsx`, `audio-show.tsx`, `audio-create.tsx`, `audio-review-actions.tsx` | section 3 |
| kabiye-en-poche | `admin/src/data-provider.test.ts`, `admin/src/resources/audios/audio-review-ui.test.tsx` | Done means 4. Mocks gain `copy`, `remove`, `createSignedUrl` |
| kabiye-en-poche | `admin/AUDIO_SETUP.md` | section 4 |
| kabiye-en-poche | `docs/tasks/audio-bucket-private.md`, `docs/archive/README.md` | move and archive line, in the branch |

Patterns to copy: `kbp-content/tests/supabase/test_atomic_load_rest.py` (skip without `KBP_LOCAL_DB`, `xdist_group("local_db")`, `local_api()` refuses a remote host), and the in-memory Supabase stand-in of `admin/src/data-provider.test.ts`.

`admin/AGENTS.md` lines that apply: "Audio writes: normalise and validate the merged row, not the patch, in every data-provider path" (decide playable on the merged row), and "Keep reviewed snapshots tied to drafts and selections across refetches and pagination" (the added `refresh()`).

`test_audio_buckets_rest.py` prepares the local database when `public.audios` has no `status` column, in this order: `local_db setup`, `00000000000000_captured_schema.sql`, `20260907212801`, `20261013120000`, `20261013180000`, `20261102120000`, the bucket `audios` (public, 10 MB, `audio/*`), then the new migration. Use `supabase_admin` for the fixture and `postgres` for the rest, as on the live project. The migrations do not replay from empty in file order (`RUNBOOK.md` of the audit). Accounts come from the local Auth admin API. The test removes its own rows, files and accounts.

## Done means

Tests 1 to 3 run against real HTTP on the local stack of `kbp-content`.

1. **Regression, the owner's intent.** With one pending, one rejected and one approved recording: anon and a signed-in user with no role list neither bucket (empty result). For each of the two callers, the pending and rejected files answer 400 or 404 in both buckets on: `GET object/public/<bucket>/<path>`, `GET object/<bucket>/<path>`, and the request that creates a signed address (`POST object/sign/<bucket>/<path>` with `expiresIn`). The same signed-address request as ADMIN on `audio-takes` answers 200, which proves that the refusal is not a malformed request. With only `20261102120000` applied and not the new migration, this test fails. Show both runs.
2. **The shipped app keeps playing, the owner's intent.** The approved file answers 200 with the same bytes at `/storage/v1/object/public/audios/<storage_path>`, with no key.
3. Anon and the user with no role cannot upload, overwrite (`PUT` and `x-upsert`), copy, move or delete a file in either bucket. The files are unchanged after the attempts. As ADMIN: an upload to `audios` for a pending row, a rejected row and an approved TTS row is refused. An overwrite of an approved file is refused, plain and with `x-upsert`. Reject, change of path and delete of a row with a public copy are refused, and pass after the copy is removed. A name change passes. Concurrency: with a rejection open and not committed in a second connection, a copy of that file waits, then is refused after the commit, and the public address answers 400 or 404.
4. `admin/src/data-provider.test.ts` proves the order of the calls: approve writes the row, then copies. Reject removes the copy, then writes the row. A failed removal writes nothing. A failed write puts the copy back. A refused copy throws `PublishError`. Single and bulk delete: a failed read or a failed removal of the public copy deletes nothing. A failed row delete puts the public copy back and keeps the private file. A failed second row of a bulk delete leaves that recording complete and names it.
5. The migration applied twice in a row gives no error.
6. By hand on the local stack, with the admin and the function running: record, listen, approve, open the public address, reject, see the address fail. Screenshots in the run notes. `mobile/` has no diff.
7. `git grep audio-bucket-private` finds only `docs/archive/` and this spec, and `docs/archive/README.md` has the line.
8. `pnpm --filter admin test`, `check-types` and `build` pass. `make test` passes in `kbp-content`, with the count of skipped tests named.

## Review slices

One review per repo, each run in that repo's worktree:

- database: `kbp-content`, base `origin/main` | storage policies, who reads which recording, the trigger
- admin: `kabiye-en-poche`, base `origin/develop` | order of storage and row writes, a private file that becomes public

## Stage 2 review (23 Dec 2026)

Codex `gpt-6-luna`, on the cheap tier because its week was at 99%. Verdict: REVISE. All four findings are folded in, none rejected. The review ran before these changes and was not repeated.

- P0, a rejection during a copy: closed with the trigger on `storage.objects` and tested on a local stack.
- P1, a failed delete could lose the recording: new order in `delete` and `deleteMany`.
- P1, the tests did not cover writes by callers without the ADMIN role: added to Done means 1 and 3.
- P2, `docs/archive/README.md` was missing from the file list: added.

## Owner decisions (23 Dec 2026)

1. The trigger on `storage.objects` is accepted.
2. A rejected recording stays in the private bucket until an admin deletes it.
3. A recording that is rejected after its approval may stay in caches for about 1 hour.
