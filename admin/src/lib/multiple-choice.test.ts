import { describe, expect, it } from 'vitest'

import { correctIndex } from '../../../mobile/src/utils/activity-answer'
import { answersByLanguage, multipleChoiceError } from './multiple-choice'

const kbp = ['keɖe', 'kabɩyɛ']
const en = ['one', 'two']
const fr = ['un', 'deux']

describe('multipleChoiceError', () => {
  it.each([
    ['a text that is a Kabiyè option', { options: { kbp }, correct_answer: 'kabɩyɛ' }],
    ['a text that is an option of one language', { options: { en, fr }, correct_answer: 'deux' }],
    ['an object that matches by language', { options: { en, fr }, correct_answer: { en: 'two', fr: 'deux' } }],
    ['an object with blank languages', { options: { en, fr }, correct_answer: { en: 'two', fr: '', kbp: null } }],
    ['a short Kabiyè list that the app never shows', { options: { en, fr, kbp: ['keɖe'] }, correct_answer: 'two' }],
  ])('accepts %s', (_, data) => {
    expect(multipleChoiceError(data)).toBeUndefined()
  })

  const required = 'Correct answer is required'
  it.each([
    ['no options', { correct_answer: 'keɖe' }, 'Options are required (kbp, en, or fr)'],
    ['empty options', { options: { kbp: [] }, correct_answer: 'keɖe' }, 'At least one set of options is required'],
    [
      'options that are not a list',
      { options: { 0: 'keɖe', kbp }, correct_answer: 'keɖe' },
      'The options of each language must be a list',
    ],
    [
      'a text that is no option',
      { options: { kbp }, correct_answer: 'one' },
      'The correct answer must be the same as one of the options',
    ],
    [
      'a text with an extra space',
      { options: { kbp }, correct_answer: 'keɖe ' },
      'The correct answer must be the same as one of the options',
    ],
    [
      'an object with the option of another language',
      { options: { en, fr }, correct_answer: { en: 'deux' } },
      'The correct answer (EN) must be the same as one of the EN options',
    ],
    ['a blank text', { options: { kbp }, correct_answer: ' ' }, required],
    ['no answer', { options: { kbp } }, required],
    ['an object with only blanks', { options: { en }, correct_answer: { en: '' } }, required],
    ['an array', { options: { kbp }, correct_answer: ['keɖe'] }, required],
    ['a number in an object', { options: { en }, correct_answer: { en: 3 } }, required],
    [
      'a text at a position that another language does not have',
      { options: { en: ['one'], fr }, correct_answer: 'deux' },
      'The EN options have no option at the position of the correct answer',
    ],
    [
      'an object at a position that another language does not have',
      { options: { en, fr: ['un'] }, correct_answer: { en: 'two' } },
      'The FR options have no option at the position of the correct answer',
    ],
    [
      'options only in French',
      { options: { fr }, correct_answer: 'deux' },
      'English learners would see no options: add EN or Kabiyè options',
    ],
    [
      'an empty French list, which the app does not replace with the English one',
      { options: { en, fr: [] }, correct_answer: 'two' },
      'French learners would see no options: add FR or Kabiyè options',
    ],
  ])('refuses %s', (_, data, message) => {
    expect(multipleChoiceError(data)).toBe(message)
  })
})

describe('answersByLanguage', () => {
  it('gives the option at the same position in each language', () => {
    expect(answersByLanguage({ options: { en, fr }, correct_answer: 'two' })).toEqual({ en: 'two', fr: 'deux' })
  })

  it('uses the first list that holds the text', () => {
    const options = { en: ['keɖe', 'kabɩyɛ'], fr: ['kabɩyɛ', 'keɖe'] }
    expect(answersByLanguage({ options, correct_answer: 'kabɩyɛ' })).toEqual({ en: 'kabɩyɛ', fr: 'keɖe' })
  })

  it('shows a text that is in no list under the first language with options', () => {
    expect(answersByLanguage({ options: { en: [], kbp }, correct_answer: 'one' })).toEqual({ kbp: 'one' })
  })

  it('keeps only the texts of an object', () => {
    expect(answersByLanguage({ options: { en, fr }, correct_answer: { en: 'two', fr: 3 } })).toEqual({ en: 'two' })
  })

  it.each([[undefined], [null], [['keɖe']], [3], [true]])('gives nothing for %j', (correct_answer) => {
    expect(answersByLanguage({ options: { kbp }, correct_answer })).toEqual({})
  })
})

describe('agreement with the app', () => {
  // Every mix of short lists that share words, so a word can sit at different positions.
  const lists = [undefined, [], ['keɖe'], ['keɖe', 'kabɩyɛ'], ['kabɩyɛ', 'keɖe'], ['one', 'keɖe', 'kabɩyɛ']]
  const words = ['keɖe', 'kabɩyɛ', 'one']
  const answers = [...words, ...words.flatMap((en) => ['', ...words].map((fr) => ({ en, fr })))]
  const rows = lists.flatMap((first) =>
    lists.flatMap((second) =>
      lists.flatMap((third) =>
        answers.flatMap((correct_answer) => [
          { options: { en: first, fr: second, kbp: third }, correct_answer },
          { options: { kbp: first, fr: second, en: third }, correct_answer },
        ])
      )
    )
  )

  it('accepts a row only if the app finds its answer, and shows the option the app marks right', () => {
    const accepted = rows.filter((row) => !multipleChoiceError(row))
    expect(accepted.length).toBeGreaterThan(0)

    const disagreements = accepted.filter((row) => {
      const shown = answersByLanguage(row)
      const wrongAnswer = (['en', 'fr', 'kbp'] as const).some((lang) => {
        const index = correctIndex(row, lang)
        return index < 0 || (shown[lang] && row.options[lang]?.[index] !== shown[lang])
      })
      // The list each learner sees must hold the right option, so it is never empty.
      // Chosen as `quiz-step.tsx` in mobile does.
      const noRightOption = (['en', 'fr'] as const).some((lang) => {
        const { kbp } = row.options
        const own = row.options[lang] ?? row.options.en
        const useKbp = !own?.length && kbp?.length
        const list = (useKbp ? kbp : own) ?? []
        return !list[correctIndex(row, useKbp ? 'kbp' : lang)]
      })
      return wrongAnswer || noRightOption
    })
    expect(disagreements).toEqual([])
  })
})
