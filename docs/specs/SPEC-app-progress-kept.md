# SPEC: app-progress-kept

Repo: kabiye-en-poche (`mobile/`). Closes the fault in `K-B8.md` line 41: the app overwrites a learner's progress after a failed read. The owner added it on 23 Dec 2026.

## The fault

The phone holds the only copy of a learner's progress. There is no account.

- `mobile/src/utils/local-storage.ts:13-21`: when the storage cannot be read, or its text cannot be parsed, `getAll` returns an empty list. `saveLessonProgress` (line 35) adds the lesson that was just finished to that empty list and writes it back. All earlier lessons are gone. `removeLessonProgress` does the same.
- `mobile/src/hooks/use-my-words.ts:83-93`: `read` has the same fault. `addMet` and `markWritten` then replace the learner's whole list of saved words. Same cause and same fix, so it is part of this spec.

Found by reading. It is rare, and it cannot be undone.

## The rule

A write never starts from a list that could not be read. Two cases differ:

- **The read fails** (`getItem` rejects): the stored text can still be good. Write nothing and report the failure. The learner tries again.
- **The text is damaged** (it does not parse, is not a list, or holds entries that are not valid): a new try gives the same result, and a refusal for ever would stop the learner from finishing any lesson. Keep a copy of the text, then go on with the entries that are valid.

## What changes

### New `mobile/src/utils/stored-list.ts`

```ts
export const damagedKey = (key: string) => `${key}_damaged`
/** The stored list, to be changed and written back. Throws when it cannot be read. */
export async function readListForWrite<T>(key: string, isValid: (item: unknown) => item is T): Promise<T[]>
```

1. `AsyncStorage.getItem(key)`. On a rejection, try once more. On a second rejection, throw it.
2. `null` gives `[]`.
3. Parse. A list where every item passes `isValid` is returned.
4. Anything else is damaged. Read `damagedKey(key)`. When it is empty, write the raw text there. When it already holds this raw text, leave it: that is a second try after a failed save. When it holds only other text, write the old copy, a line break, then the raw text. No damaged text is ever dropped. The copy is plain text and is never parsed. A failure of this step throws, so nothing is overwritten without its copy.
5. Return the valid items, or `[]` when it is not a list.

The copy has no screen. It keeps the data for a later repair.

### `mobile/src/utils/local-storage.ts`

- `saveLessonProgress` and `removeLessonProgress` use `readListForWrite(PROGRESS_KEY, isLocalProgress)`. An entry is valid when it is an object with a text `lessonId` and a text `completedAt`. A wrong optional `score` does not make it invalid: a finished lesson is worth more than its score.
- `clearAll` also removes the damaged copy. The learner asked to erase everything.
- `getAll` gets two changes. It returns `[]` when the parsed value is not a list. Today it returns the value itself, and `.find` or `.map` then throws. It also skips the entries that do not pass `isLocalProgress`: one `null` in the list makes `p.lessonId` throw, and Learn then shows "We could not load your path". It still returns `[]` after a failed read. It only serves to show the progress, so nothing is lost by that.
- `getLessonProgress` and `getCompletedLessonIds` do not change.

### `mobile/src/hooks/use-my-words.ts`

- `addMet` and `markWritten` use `readListForWrite(MY_WORDS_KEY, isMyWord)` inside the queue. An entry is valid when it is an object with a text `headword`, a text `firstSeen` and a `writtenCount` that is a whole number, 0 or more. A wrong optional `lexemeId` does not make it invalid.
- `read` stays for display. It skips the entries that do not pass `isMyWord`: one `null` in the list crashes every screen that calls `useMyWords`, so the app does not open and the learner never reaches the save that repairs the list. The writes do not use `read`: `readListForWrite` still sees the entries that are not valid and copies the raw text. The comment of `read` says that losing the list costs only a count. Correct the comment: the words are the learner's own list.
- The queue already goes on after a mutation that throws.

### Callers

- `useCompleteLesson`, called in `handleLessonComplete` of `screens/lesson.tsx`: the hook does not change. A refused write already shows "Failed to complete lesson. Please try again." The stored session is cleared only after a success, so the lesson stays on its last screen and the learner can tap again.
- `screens/lesson.tsx:135`, `addMet`: its `catch` is silent, so a refused save would lose the words of the lesson. Keep the silent `catch` there, and try again at the finish button: when `savedTotal` is still `undefined` and the lesson has words, `handleLessonComplete` first awaits `addMet` with the same words, inside its `try`. A failure shows the same "Failed to complete lesson" message, and the learner taps again. A second `addMet` with words that are already saved changes nothing (`mergeWords`).
- `handleLessonComplete` now has a wait before `isPending` turns true. Guard the whole function with a ref, so that a second tap does not run it twice and leave two screens.
- `screens/lesson.tsx`, `void markWritten(effect.headword)`: add a `catch` that logs with `console.error`, or the rejection is unhandled. One spelling is then not counted.
- `screens/dictionary/word.tsx`, "Practise": it has no `catch`. On a failure show `toast.error(t`Error`, { description: t`Could not save the word. Please try again.` })` and stay on the page. The new text needs its French: `Impossible d'enregistrer le mot. Veuillez réessayer.` Run `pnpm i18n:extract` in `mobile/`, then fill in the French in `src/locales/fr/messages.po`. There is no compile script: only `messages.po` is in the repo.

## Limits

- When the phone itself answers "nothing stored" for a list that exists, the app cannot tell. That case stays.
- Progress that was already overwritten cannot come back.
- Two saves of progress at the same moment are not queued. The finish button blocks a second tap while the first one runs. Not in this spec.
- No key and no stored shape changes, so an update and a return to the older version both read the same data.

`mobile/AGENTS.md`: none of its lines concerns storage.

## Who can read what

Nothing leaves the phone. No table, column, policy, view or function changes. The damaged copy is in the app's own storage, beside the original.

## Release

This is a JavaScript change with no native part. It reaches learners only with an app update. No server change and no minimum version is needed.

## Done means

1. Regression tests, each failing on today's code. Copy the `AsyncStorage` mock of `mobile/src/hooks/__tests__/use-my-words.test.ts`.
   - in a new `mobile/src/utils/__tests__/local-storage.test.ts`: with 3 lessons stored and `getItem` rejecting, `saveLessonProgress` rejects and `setItem` is never called. With one rejection and then a success, the list holds 4 lessons.
   - in the same file: with a damaged text, the raw text goes to `user_progress_damaged` before the new list is written. With one bad entry among 3, the 2 good ones stay. A second, different damaged text is added after the first copy, and the first copy is still there. The same text is not added twice. When the copy cannot be written, the original is not touched.
   - in the same file, for `removeLessonProgress`: with `getItem` rejecting, it rejects and `setItem` is never called. With one bad entry among 3, the raw text is copied, the asked lesson is removed and the other good one stays.
   - in the same file, for `getAll`: a stored `{}` gives `[]`. A `null` entry is skipped and the good one beside it stays.
   - in `use-my-words.test.ts`: with words stored and `getItem` rejecting, `addMet` and `markWritten` reject and `setItem` is never called. The next `addMet`, with a working storage, keeps all the earlier words.
   - for the finish button, in `mobile/src/screens/__tests__/lesson-path.test.tsx`, which already renders the screen with a mock of `useMyWords`: `addMet` fails at the end of the walk, the tap on the finish button saves the words and then the lesson. When it fails again, the message shows and the lesson is not recorded.
2. By hand on a simulator with a development build: put a damaged text in `user_progress`, finish a lesson, and check that the lesson is recorded and that the copy exists. Then "Reset progress" removes both.
3. By hand: a normal lesson from start to end, then a restart of the app. The lesson is still done, and its words are in My words.
4. `pnpm --filter ./mobile test`, `check-types` and `lint:check` pass. (`--filter mobile` matches no package and still exits 0.)
