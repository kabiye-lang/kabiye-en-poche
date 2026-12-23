type MultipleChoiceData = Record<string, unknown>

const LANGUAGE_NAMES: Record<string, string> = { kbp: 'Kabiyè', en: 'EN', fr: 'FR' }

function optionLists(data: MultipleChoiceData): [string, unknown[]][] {
  return Object.entries(data.options ?? {}).filter((entry): entry is [string, unknown[]] => Array.isArray(entry[1]))
}

/**
 * The right answer of each language, from either stored form.
 *
 * `correct_answer` is one text for all languages, or an object by language. A text is
 * matched by position, as `correctIndex` in `mobile/src/utils/activity-answer.ts` does:
 * the two must agree, or the editor sees another answer than the learner.
 */
export function answersByLanguage(data: MultipleChoiceData): Record<string, string> {
  const answer = data.correct_answer
  const answers: Record<string, string> = {}

  if (answer && typeof answer === 'object' && !Array.isArray(answer)) {
    for (const [lang, value] of Object.entries(answer)) {
      if (typeof value === 'string') answers[lang] = value
    }
    return answers
  }

  if (typeof answer !== 'string' || !answer) return answers

  const lists = optionLists(data)
  const holder = lists.find(([, list]) => list.includes(answer))
  if (!holder) {
    // Shown under the first language with options, so the editor can correct it.
    const first = lists.find(([, list]) => list.length > 0)
    if (first) answers[first[0]] = answer
    return answers
  }

  const index = holder[1].indexOf(answer)
  for (const [lang, list] of lists) {
    const option = list[index]
    if (typeof option === 'string') answers[lang] = option
  }
  return answers
}

/**
 * Refuses a row that leaves a learner in English or French with no options, or with a list too
 * short to hold the right answer.
 *
 * Follows `quiz-step.tsx` in mobile for the list on screen, and `correctIndex` for the position.
 */
function shownListError(lists: [string, unknown[]][], answer: string | Record<string, unknown>): string | undefined {
  const options: Record<string, unknown[] | undefined> = Object.fromEntries(lists)

  for (const lang of ['en', 'fr']) {
    const own = options[lang] ? lang : 'en'
    const shown = options[own]?.length ? own : 'kbp'
    const list = options[shown]
    if (!list?.length) {
      const learners = lang === 'en' ? 'English' : 'French'
      return `${learners} learners would see no options: add ${LANGUAGE_NAMES[lang]} or Kabiyè options`
    }

    const positions =
      typeof answer === 'string'
        ? lists.map(([, values]) => values.indexOf(answer))
        : [shown === 'kbp' ? 'kbp' : lang, 'en', 'fr', 'kbp'].map((key) =>
            answer[key] ? (options[key] ?? []).indexOf(answer[key]) : -1
          )
    const index = positions.find((position) => position >= 0) ?? -1
    if (list[index] == null)
      return `The ${LANGUAGE_NAMES[shown]} options have no option at the position of the correct answer`
  }
  return undefined
}

/** Why a multiple-choice activity cannot be saved, or undefined. Compares exactly, as the app does. */
export function multipleChoiceError(data: MultipleChoiceData): string | undefined {
  const options = data.options as Record<string, string[] | undefined> | null | undefined
  if (!options || typeof options !== 'object') return 'Options are required (kbp, en, or fr)'
  const hasOptions = [options.kbp, options.en, options.fr].some((list) => (list?.length ?? 0) > 0)
  if (!hasOptions) return 'At least one set of options is required'
  if (Object.values(options).some((list) => list != null && !Array.isArray(list)))
    return 'The options of each language must be a list'

  const answer = data.correct_answer
  const lists = optionLists(data)

  if (typeof answer === 'string') {
    if (!answer.trim()) return 'Correct answer is required'
    if (!lists.some(([, list]) => list.includes(answer)))
      return 'The correct answer must be the same as one of the options'
    return shownListError(lists, answer)
  }

  if (!answer || typeof answer !== 'object' || Array.isArray(answer)) return 'Correct answer is required'
  if (Object.values(answer).some((value) => value != null && typeof value !== 'string'))
    return 'Correct answer is required'

  const answers = Object.entries(answersByLanguage(data)).filter(([, value]) => value.trim())
  if (answers.length === 0) return 'Correct answer is required'
  for (const [lang, value] of answers) {
    if (!lists.some(([key, list]) => key === lang && list.includes(value))) {
      const name = LANGUAGE_NAMES[lang] ?? lang
      return `The correct answer (${name}) must be the same as one of the ${name} options`
    }
  }
  return shownListError(lists, answer as Record<string, unknown>)
}
