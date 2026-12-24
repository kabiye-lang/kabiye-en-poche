# SPEC: admin-lesson-activities

Repo: kabiye-en-poche. Closes two faults found on the way in the audit: `K-B9.md` line 37 (a multiple-choice activity cannot be saved) and `K-B7.md` line 44 (sections and activities in no fixed order). The owner added them on 23 Dec 2026.

## The faults

- **Multiple choice.** `validateActivityData` (`admin/src/components/inputs/activity-data-form.tsx:110-118`) wants `correct_answer` to be an object with languages. All 519 multiple-choice rows of the local copy store a plain text: 307 with Kabiyè options, 212 with English and French options. So each save is refused.
- **The form damages such a row.** `MultipleChoiceFields` (line 452) reads the text as an object, so the three "Correct answer" fields are empty. Typing in one spreads the text into single letters (`{ 0: 'a', 1: 'l', … }`). To relax the check alone would let that be saved.
- **Order.** The two `ReferenceManyField` of `admin/src/resources/lessons/lesson-edit.tsx` (lines 59 and 70) have no `sort`, so the server gets `id DESC`. The editor does not see the order that the learner gets.

## What the app accepts

`mobile/src/utils/activity-answer.ts`, `correctIndex`: a plain text is looked for in every list of options, and its position is the answer in all languages. An object is read by language. Both forms are valid and stay valid. The app does not change.

## What changes

### New `admin/src/lib/multiple-choice.ts`

- `answersByLanguage(data): Record<string, string>`
  - An object that is not an array: return its text values. Leave out any other value.
  - A text: find its position in the first list that holds it, in the order of `Object.values(data.options)`, as `correctIndex` does. Then return the option at that position for each language that has one.
  - A text that is in no list: return it under the first language that has options, so the editor sees it.
  - Nothing, an array, a number or a boolean: `{}`.
- `multipleChoiceError(data): string | undefined`
  - No options in any language: today's messages, unchanged.
  - A text: it must be non-blank and equal one option in some language.
  - An array, a number, a boolean, or an object with a value that is not a text, `null` or `undefined`: `Correct answer is required`.
  - An object: at least one non-blank answer, and each non-blank answer must equal an option of its own language.
  - Added in review, 23 Dec 2026: each `options` entry is a list, `null` or `undefined`. English and French learners must each see options, and the list they see must hold an option at the position of the right answer. The list they see is the one of `quiz-step.tsx`: `options[lang] ?? options.en`, then `kbp` when that one is empty. The owner's side approved the refusal of a row that shows no options. No stored row is changed.
  - The messages: `Correct answer is required` and `The correct answer (EN) must be the same as one of the EN options`. The language is named for an object. For a text: `The correct answer must be the same as one of the options`.

### `activity-data-form.tsx`

- The `multiple_choice` case of `validateActivityData` returns `multipleChoiceError(data)`.
- `MultipleChoiceFields`: `correct = answersByLanguage(data)`. An edit of an answer writes the object form, `{ ...answersByLanguage(data), [lang]: v }`. A row that is saved without an edit of its answer keeps its plain text.

### `lesson-edit.tsx`

- `sort={{ field: 'position', order: 'ASC' }}` on both `ReferenceManyField`.

## Edge cases

- An editor corrects the spelling of the right option: the stored answer no longer matches, and the save is refused with the message above. Today, for an object row, that save goes through and the app then has no right answer.
- Compare exactly, as the app does with `indexOf`: no trim and no Unicode change.
- `read_choose`, `listen_choose` and the other types keep their rules.
- The text of the error under an untouched field needs the change to `FormError` in `SPEC-admin-required-text.md` (section 6 of the handoff). Do not make that change here: two branches would then edit the same line. Until section 6 is merged, the save of an untouched bad answer is refused with React-admin's general message, as today.
- Two activities with the same `position`: the database allows it, and there is none in the local copy. Their order is then not fixed, in the admin and in the app. This spec does not change that. The list shows the position, so the editor can see it and correct it.
- The list on the tab shows 25 rows at most. The longest lesson of the local copy has 22 activities.

## Who can read what

No table, column, policy, view or function changes. No stored row is rewritten, except the one that an editor saves.

## Done means

1. Regression tests, each failing on today's code:
   - in a new `admin/src/lib/multiple-choice.test.ts`, with the options `keɖe` and `kabɩyɛ`: a plain text answer passes, an answer that is no option is refused, an object is checked by language, and `answersByLanguage` gives the French option at the position of an English text. A text that is in two lists at different positions gives the position of the first list. An array and `{ en: 3 }` are refused.
   - in a new `admin/src/components/inputs/activity-data-form.test.tsx` (helpers of `audio-review-ui.test.tsx`): the edit form of a row with a plain text answer shows it. A save after a change of `position` calls `update` with `correct_answer` still a text. A change of the answer sends an object with languages and no numeric key.
   - in the same file or in a lesson test: the lesson page asks for `lesson_contents` and `lesson_activities` with the sort `position ASC`.
2. By hand on a local stack: open and save one row of each kind (Kabiyè options, English and French options). Then run the check on all the multiple-choice rows, 519 in the audit copy, with 0 refused:
   - Export them to a file outside the repo: `docker exec supabase_db_kabiye-audit psql -U postgres -At -c "select json_agg(json_build_object('id', id, 'data', data)) from lesson_activities where activity_type = 'multiple_choice'" > <file>`.
   - Read the file in a temporary Vitest file that calls `multipleChoiceError(row.data)` for each row, prints the number of rows and the refused ids, and expects no refused id. A count of 0 rows is a failure. Do not commit this file.
3. By hand: a lesson with 22 activities shows them in the order of `position`.
4. `pnpm --filter admin test`, `check-types` and `build` pass.
