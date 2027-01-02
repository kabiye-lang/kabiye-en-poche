# Audio Recording & Management Setup

## Overview

The admin panel supports:

- **Record audio** in the browser (MediaRecorder)
- **Trim silence** at start/end (Web Audio API → WAV)
- **Convert to WAV** before the upload, in the browser: WebM, Ogg and MP4 with Opus, which iPhones do not play or cut off. WAV, MP3 and M4A (AAC) are stored as they are. The `upload-audio` function does not convert: a file sent to it directly is stored unchanged
- **Upload** to the private `audio-takes` bucket via Edge Function
- **Search & select** existing audios when entering `audio_url`
- **Manage audios** (list, edit tags) in the Audios section

## Setup Steps

### 1. Database

Already in place on the live project: the `audios` table, the public `audios` bucket and the
delete trigger (step 4). The private `audio-takes` bucket and the storage policies come from the
migration in step 2. The others were created in the dashboard and have no migration file in this
repo — the `20240225…` migrations this page used to cite never existed — so there is nothing to push. The table is recorded in the pipeline
repository's schema capture, `kbp-content/supabase/migrations/00000000000000_captured_schema.sql`.
Steps 2–4 describe setting up a new project.

### 2. Create Storage Buckets

In Supabase Dashboard → Storage, create the bucket **audios** and set it as **Public**. The app plays
approved recordings by their public address.

Then run `kbp-content/supabase/migrations/20261223120000_audio_private_review_bucket.sql` in the SQL
Editor, after `20261102120000_captured_security.sql`. It creates the private bucket **audio-takes**,
the policies on `storage.objects` and two triggers:

| Bucket | Holds | Who reads | Who writes |
|---|---|---|---|
| `audio-takes` (private) | Every recording, until an admin deletes it | ADMIN, through a signed address of 1 hour | ADMIN uploads and deletes |
| `audios` (public) | A copy of the approved native recordings, at the same path | Anyone who has the address. Only ADMIN lists the files | ADMIN uploads and deletes |

- `audio-takes` policies: `audio_takes_admin_select`, `audio_takes_admin_upload`, `audio_takes_admin_delete`.
- `audios` policies: `audios_storage_admin_select`, `audios_storage_admin_upload`, `audios_storage_admin_delete`.
- ADMIN means a signed-in user with `user_role = 'ADMIN'`. No policy lets anyone overwrite a file.
- The database refuses a file in `audios` unless its row is approved and native. This applies to the dashboard and the service role too.
- The database refuses to reject a recording, change its file or delete its row while its public copy exists. Remove the public copy first, then reject. The admin does this in the right order. Do the same in the SQL Editor.

### 3. Deploy Edge Function

```bash
npx supabase functions deploy upload-audio --no-verify-jwt
```

- **upload-audio**: `multipart/form-data` with `audio` (file), `name`, `description`, `tags` (comma-separated).  
  Auth uses the new JWT Signing Keys via `auth.getClaims()`, so the function is deployed with JWT verification off and verifies the token itself (the live function has `verify_jwt: false`; this repo has no `supabase/config.toml` to carry that setting).  
  Storage deletion on row delete is handled by a DB trigger (see step 4) using the Storage REST API—no edge function needed.

### 4. Trigger: Delete Storage on Row Delete (Optional)

The trigger `on_audios_delete_storage` (function `delete_audio_from_storage`) deletes the storage file when an audios row is deleted (covers direct SQL/cascades). It knows the public `audios` bucket only: the admin deletes the public copy, the row and the private file itself, and an SQL delete leaves the private file in `audio-takes`. Uses `extensions.http` to call the Storage API directly—no edge function required. It exists on the live project; like the table, it has no migration file.

**One-time setup** – add secrets to Supabase Vault (Dashboard → Project Settings → Vault, or SQL Editor):

```sql
SELECT vault.create_secret(
  'https://YOUR_PROJECT_REF.supabase.co',
  'Supabase Url',
  'Base project URL (no trailing slash)'
);
SELECT vault.create_secret(
  'your-service-role-key',
  'Service Role Key',
  'Service role key for Storage API auth'
);
```

Get both from Dashboard → Project Settings → API.

### 5. Use in Admin

- **Lesson contents** (examples), **lesson activities** (audio, listen_choose, listen_type): use the "Pick" or "Pick audio" button next to the URL field.
- **Audios** (nav): browse, search, edit tags.

## Flow

1. **Record**: Click "Record" tab → Start → Stop → (optional) Trim silence → Name → Upload.
2. **Review**: a new recording is pending, in the `audios` table and the private `audio-takes` bucket. Listen to it in **Audios**, then approve it. The admin then copies the file to the public `audios` bucket.
3. **Search**: Click "Search" tab → filter by name → play → Select. Only approved native recordings are listed, and their public URL is inserted into the field.
4. **Reject**: the admin removes the public copy, then rejects the recording. The private file stays until an admin deletes the recording. A copy can stay in caches for about 1 hour.
