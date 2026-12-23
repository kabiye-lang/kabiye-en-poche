import { describe, expect, it } from 'vitest'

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
  ])('accepts %s', (_, data) => {
    expect(multipleChoiceError(data)).toBeUndefined()
  })

  const required = 'Correct answer is required'
  it.each([
    ['no options', { correct_answer: 'keɖe' }, 'Options are required (kbp, en, or fr)'],
    ['empty options', { options: { kbp: [] }, correct_answer: 'keɖe' }, 'At least one set of options is required'],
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
