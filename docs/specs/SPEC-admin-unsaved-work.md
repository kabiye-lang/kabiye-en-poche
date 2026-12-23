# SPEC: admin-unsaved-work

Repo: kabiye-en-poche. Closes B10 and B11 (`K-B8.md` rows 9 and 10).

## The fault

An editor types in a lesson, a section or an activity, then refreshes, presses Back, clicks the menu or closes the tab. The text is gone, with no question. The same happens to a recording that is not saved yet.

React-admin's `warnWhenUnsavedChanges` is not enough. Tested on a copy of the admin on 23 Dec 2026:

- It does nothing under `<BrowserRouter>` (`admin/src/App.tsx:41`). It needs a data router.
- After a save that the server refuses, it stays silent, even when the editor types more. The text is then lost on the next click. This is the worst moment, because `admin-edit-conflicts` adds refused saves.
- It does not ask at "Log out".
- The audio pages and the audio picker are not React-admin forms.
- The router allows one blocker at a time, and the picker sits inside a form.

## What changes

One list of unsaved work, and one blocker that reads it. A prototype of this design passed seven cases in Chromium: refused save then menu, save then menu, "yes" to the question, log out with "no" then "yes", lesson tabs, an untouched form, and a typed audio form.

### New `admin/src/hooks/use-unsaved-work.ts`

```ts
const pending = new Set<object>()
export const hasUnsavedWork = () => pending.size > 0
export const discardUnsavedWork = () => pending.clear()
/** Registers unsaved work while `active` is true. The returned function takes it off the list after a save. */
export function useUnsavedWork(active: boolean): () => void
/** The question of the blocker and of "Log out". True when the editor may leave. */
export function confirmLeave(): boolean
/** `mutationOptions` of a delete button: `onSettled` without an error calls discardUnsavedWork(). */
export const discardAfterDelete
```

- An effect adds the component's own key while `active` is true, and removes it when `active` turns false or the component unmounts.
- The returned `release()` removes the key at once and keeps it off until `active` has been false again. A save calls it before the redirect.

### New `admin/src/components/form-unsaved-work.tsx`

`<FormUnsavedWork />` renders nothing and goes inside a React-admin form.

- Dirty test: `Object.keys(useFormState().dirtyFields).length > 0`, as in React-admin's own `useWarnWhenUnsavedChanges`. `isDirty` can be true on an untouched form. A field that still holds the value prefilled by the link (`useRecordFromLocation`) does not count: "Create" on a lesson prefills `lesson_id`, and an untouched new activity asked.
- It registers a mutation middleware with `useRegisterMutationMiddleware` from `ra-core`: `const result = await next(resource, params); release(); return result`. A save that throws does not reach `release()`, so the question stays on.

### New `admin/src/components/unsaved-work-blocker.tsx`

- `useBlocker` from `react-router-dom`. It blocks when `hasUnsavedWork()` and the page changes. Two paths are the same page when they are equal after `/\/\d{1,2}$/` is removed: `/lessons/<id>` and `/lessons/<id>/1` are tabs of one form.
- When blocked: wait one tick (`setTimeout` 0), then test `hasUnsavedWork()` again. Nothing left: `proceed()` without a question.
- Otherwise `window.confirm('You have changes that are not saved. Leave this page and lose them?')`. Yes: `discardUnsavedWork()` and `proceed()`. No: `reset()`.
- One `beforeunload` listener that calls `preventDefault()` when `hasUnsavedWork()`.

### `admin/src/App.tsx`

- Replace `<BrowserRouter basename="/">` with a module-level `createBrowserRouter([{ path: '*', element: <><UnsavedWorkBlocker /><AdminApp /></> }])` and `<RouterProvider router={router} />`. `AdminApp` is today's `<Admin>…</Admin>`.
- Keep the blocker here and not in `layout.tsx`. `layout.test.tsx` and `audio-review-ui.test.tsx` use a `MemoryRouter`, where `useBlocker` throws.

### `admin/src/components/user-nav.tsx`

- "Log out": when `hasUnsavedWork()`, ask the same question. No: stay. Yes: `discardUnsavedWork()`, then `logout()`.

### Every form

- `<FormUnsavedWork />` as the first child of each `SimpleForm` in the create and edit pages of units, lessons, lesson-contents, lesson-activities, alphabet-letters, categories, topics and cms-pages.
- `lesson-edit.tsx` is a `TabbedForm`: put it inside the first `FormTab`.
- React-admin resets the form after a delete with `keepValues`, and `react-hook-form` 7.91 then keeps it dirty, so a delete asked. The six edit pages with a Delete button use a new `admin/src/components/edit-toolbar.tsx`: React-admin's default toolbar, with `mutationOptions={discardAfterDelete}` on `DeleteButton`. `onSettled` runs before the redirect, and it keeps the default notification and redirect.

### Audio pages

- `audio-create.tsx`: active when there is a file, a recording, a recording in progress, text in name, description or tags, or a review field that differs from its default (the Kabiyè text is typed there). Call `release()` before each `redirect` that follows a stored row.
- `audio-edit.tsx`: active when there is a new file, a new recording, a recording in progress, or a field that differs from the `opened` record. Call `release()` before both redirects of `handleSubmit`. Its `DeleteButton` takes `mutationOptions={discardAfterDelete}`.
- `audio-picker-modal.tsx`: active when there is a recording, or one in progress. The dialog keeps its recording when it is closed, so the question also comes when the dialog is closed.
- "Cancel" on these pages uses `redirect`, so it asks too.

## Out of scope

A session that ends by itself (the token is refused) still sends the editor to the sign-in page. That is React-admin's own path.

## Done means

1. Regression tests, each failing on today's code, in a new `admin/src/components/unsaved-work.test.tsx` with `createMemoryRouter`. Copy the helpers of `audio-review-ui.test.tsx`. Stub `window.confirm`.
   - B10: edit a topic, `update` rejects, navigate to `/units`. `confirm` is called once, and with "no" the typed text is still in the field.
   - B11: a name typed on the audio create page, navigate away, `confirm` is called.
   - Two faults found during the build, so these two fail on the first version of this spec and not on the old code: a delete of a changed topic asks nothing, and an untouched activity opened from its lesson asks nothing.
2. By hand in a browser on a local stack:
   - menu, Back, refresh and close on a lesson, a section, an activity, a new section, a new recording and a recording in the picker: each one asks.
   - a successful save and a successful delete ask nothing.
   - each of the 16 create and edit forms, opened and left untouched, asks nothing. Check a section with examples and an activity with data, because their nested fields are the risk.
   - a change of tab inside a lesson asks nothing and keeps the text.
   - a deep link opened signed out still goes to `/login`, then to the page.
3. `pnpm --filter admin test`, `check-types` and `build` pass.
