# SPEC: admin-required-text

Repo: kabiye-en-poche. Closes B7 and R9 (`K-B7.md` row 17, `K-G4` 8). It also closes `K-G4` 22 (topics and categories accept spaces), which has the same cause.

## The faults

- **B7.** React-admin's `required()` does not trim. Three spaces in each field make a blank row on 7 of 7 forms. Topics and categories have no rule at all.
- **R9.** Content (EN) and Content (FR) of a section and of a CMS page have no rule and no mark. The database refuses an empty one, and the editor sees `null value in column "content_fr" …`.

## What changes

### New `admin/src/lib/required-text.ts`

`export const requiredText = () => validator`: the same message key as React-admin (`ra.validation.required`), returned when the value is `null`, `undefined`, or a string that is empty after `trim()`. The validator carries `isRequired = true`, as React-admin's `required()` does, so the label gets its star.

It changes no typed text. A title with a space at the end is saved as typed.

### Use it in place of `required()` on text fields

Create and edit pages of each:

| Resource | Fields |
|---|---|
| units | `title_en`, `title_fr`, `code` |
| lessons | `title_en`, `title_fr` |
| lesson-contents | `title_en`, `title_fr`, and new: `content_en`, `content_fr` |
| cms-pages | `slug`, `title_en`, `title_fr`, and new: `content_en`, `content_fr` |
| alphabet-letters | `id`, `description_en`, `description_fr` |
| topics, categories | new: `name` |

Keep `required()` on selects and references.

### `admin/src/components/inputs/markdown-input.tsx`

- Show the mark: `useInput` returns `isRequired`. Add ` *` after the label, as the audio pages do.

### `admin/src/components/form-error.tsx`

- It shows an error only when the field `isTouched`. The Markdown editor never reports a blur, so its error would never show. Show it when the field is touched or the form was submitted (`useFormState().isSubmitted`).
- `ra-input.tsx` and `audio-url-input.tsx` use the same component and get the same behaviour.

### `admin/src/components/inputs/activity-data-form.tsx` (added after the verify)

- It uses `FormError` too, so its error now shows after a refused save. The rule of `data` depends on `activity_type`, and the form checks `data` again only when `data` changes. So the error of the old type stayed after a change of type. After a first save attempt, a change of type now checks `data` again.

## Edge cases

- Existing rows: the local copy has no blank title or name. An old section with an empty content in one language can no longer be saved until that language is filled. That is the same rule as the database, except for an empty string, which the database accepts. The owner said yes to both languages on 23 Dec 2026.
- Examples and activity data keep their own rules.
- A no-break space is trimmed by JavaScript's `trim()`.

## Who can read what

No table, column, policy, view or function changes. No stored row is rewritten.

## Done means

1. Regression tests, each failing on today's code, in a new `admin/src/lib/required-text.test.tsx` (jsdom, helpers of `audio-review-ui.test.tsx`):
   - B7: the topic create form with three spaces in the name, Save: the data provider's `create` is not called and "Required" shows.
   - R9: the section create form with titles and English content only, Save: `create` is not called, and an error shows under Content (FR).
2. By hand on a local stack: spaces only are refused on all 7 forms of `K-B7.md` row 17. A normal row is still created on each.
3. `pnpm --filter admin test`, `check-types` and `build` pass.
