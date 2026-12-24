# SPEC: the kabiye admin keeps typed text and tells the truth when something fails

Admin only (`admin/`). No migration, no change to who may do what.
Evidence: `/Users/mrk/devs/_audits/2026-12-22/kabiye-en-poche/` `K-G3.md` 2, 3, 4, 5, 8, 9; `K-G4.md` 9, 10, 11, 13, 15, 16; `K-B8.md` 12, 13; FOLLOWUPS.md ("Admin deletes", "Letter ID field").

## Faults and fixes

1. **A failed load says "Element does not exist" or "No Lessons found".** An error state with a sentence and "Try again", in lists and in edit and Show pages, with no jump to the list. "Not found" only for a real empty answer.
2. **A 403 signs the editor out and the text is gone.** A 403 keeps the page and says that the action is not allowed. A 401 still ends the session, but the message comes first and the typed text stays until the editor leaves.
3. **Leaving a form with unsaved changes** gives no warning: `warnWhenUnsavedChanges` on every edit and create form, also between the tabs of a lesson.
4. **Saving offline hangs with no message,** and the write runs later by itself. Offline, a write fails at once with "You are offline. Nothing was saved." and the text stays. No write waits in the background.
5. **A slow save moves the next page.** Redirect only when the editor is still on the form that was saved.
6. **"Upload new" and "Record new" on an audio** show "Uploading…" and are disabled from the click on, as Create does.
7. **The dictionary search** says "Searching…" and "No word found".
8. **Sign-in:** empty fields are marked, the button is off while it runs, the wrong-password message stays by the form, and an ordinary user reads "This account has no access to the admin" in place of an empty form.
9. **Raw server words** in notices: one function maps the usual ones (offline, not allowed, already deleted, out of range, duplicate) to a plain sentence. Anything else says "Something went wrong" with the raw text below it. It covers `Cannot coerce the result to a single JSON object`.
10. **"The form is not valid"** with no field marked: custom and Markdown fields show their message after Save, and required fields carry a star.
11. **The Letter ID** is read-only on the edit page.
12. **Delete dialogs** name units, lessons and CMS pages by title, not by id.

## Done means

- A test per fault that fails on the base.
- Tried in a browser against the local stack with simulated answers: 1, 2, 4 and 5.
- `admin/` tests, type check and build pass. (Lint cannot run with TypeScript 7.)

## Out of scope

The audio picker, the look of the forms, the export limit, page titles, `updated_at`, one Unicode form for new text.

## Checked on today's base (`62c69bf`, 24 Dec 2026)

- **3 is fixed already** (`FormUnsavedWork`, `UnsavedWorkBlocker`). Do not build it and do not add `warnWhenUnsavedChanges`: the router allows one blocker. The tabs of a lesson are one page and keep their text.
- **6 is mostly fixed.** `audio-edit.tsx` disables Save from the click on. Left: the button says "Saving..." while a new file goes up. It must say "Uploading…" when there is a new file, "Saving..." otherwise.
- **10 is mostly fixed.** `FormError` shows after a submit and `MarkdownInput` has a star. Left: the star on the other custom fields (`RaInput`, `AudioUrlInput`, and `ActivityDataFormInput` if it is required). Check every custom input that takes `validate`.
- **12 is mostly fixed.** Units and lessons are named by title. Left: `cms_pages`.
- 1, 2, 4, 5, 7, 8, 9 and 11 are still there.

Gotcha that applies (`admin/AGENTS.md`): every React-admin form keeps `<FormUnsavedWork />` as its first child.

## Design points

Read the React-admin 5.15.7 source in `node_modules` before you override a controller option. Follow the intent when the source proves a point below wrong, and report it.

**Load errors (1).** One shared wrapper each for `List`, `Edit` and `Show` (for example `admin/src/components/pages.tsx`), used by all nine resources. A failed load shows one sentence and a "Try again" button that refetches. There is no redirect and no "does not exist". A real missing row (`PGRST116`) keeps React-admin's "does not exist" and its jump to the list. The two `ReferenceManyField` lists in `lesson-edit.tsx` need the error state too. A failed background refetch must not replace a form that is already open.

**401 and 403 (2).** Wrap `checkError` in `auth-provider.ts`.
- 403: resolve, so the normal error notice shows "not allowed" and the page stays.
- 401 without unsaved work: as today.
- 401 with unsaved work (`hasUnsavedWork()`): no sign-out and no navigation. A message that stays on screen says that the session has ended, that nothing was saved, and that the editor must copy the text before signing in again. It has a "Sign in again" button that asks through `confirmLeave()` and then signs out. Do not depend on React-admin's notice alone: `useLogoutIfAccessDenied` shows nothing when `checkAuth` fails too.
- The layout must not take the form away. After a 401, `getPermissions` gives nothing, `useRequireAdmin` returns `error`, and `layout.tsx` replaces the page on the next refetch (for example on window focus). An admin who was let in keeps the open page while there is unsaved work. An account whose role is read and is not ADMIN is still signed out.

**Offline (4).** `networkMode: 'always'` for mutations and queries in the `QueryClient`, so nothing is paused. Keep `refetchOnReconnect` on: TanStack turns it off by default with `always`. Every write in the data provider, and every audio upload, checks `navigator.onLine === false` first and throws "You are offline. Nothing was saved." When the browser says it is online and the request still fails, the answer can be lost after the write. Do not claim that nothing was saved then: "Could not reach the server. Check your connection, then check whether the change was saved."

**Late save (5).** Compare where the editor is when the save ends with the form that was saved. Unmounted, or another record of the same resource: no redirect, but the "saved" notice still shows. It covers `Edit`, `Create`, the custom `onSuccess` of lesson contents and lesson activities, and the hand-written audio create and edit pages. The late save must not take the next page's unsaved work off the list.

**Sign-in (8).** `login` in `auth-provider.ts` reads the role of the user who just signed in. Not ADMIN: sign out and throw "This account has no access to the admin". The message stays in the card with `role="alert"` until the next try. An existing session that is refused by `useRequireAdmin` shows the same sentence on the sign-in page. `useRequireAdmin` stays the gate: do not weaken it. Button: "Signing in…", disabled.

**Messages (9).** One function in `admin/src/lib/` (for example `error-message.ts`), applied around the whole data provider and used by sign-in and the audio pages. Map on the code or the status, not on English text, where one exists: offline, 42501 or 403, `PGRST116`, 22003, 23505. Sentences that the admin already writes itself (`CHANGED_SINCE_OPENED`, the lesson-in-use text, the audio messages) pass unchanged. Keep `status` and `body` on the error: `checkError` and `errorCode` need them. The raw text goes on its own line under "Something went wrong", and the notice must show the line break.

**Letter ID (11).** `readOnly`, not `disabled`: a disabled field drops its value from the form.

## Left out

A slow delete that ends after the editor has moved on. It is not in the faults above.
