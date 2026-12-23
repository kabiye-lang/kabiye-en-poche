import AsyncStorage from '@react-native-async-storage/async-storage'

import { localProgressStorage } from '../local-storage'

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(),
  setItem: jest.fn(),
  multiRemove: jest.fn(),
}))

const KEY = 'user_progress'
const COPY_KEY = 'user_progress_damaged'

const getItem = AsyncStorage.getItem as jest.Mock
const setItem = AsyncStorage.setItem as jest.Mock

const done = (lessonId: string) => ({ lessonId, completedAt: '2026-10-01T00:00:00.000Z' })
const three = JSON.stringify([done('a'), done('b'), done('c')])
/** Valid JSON, but its middle entry is not a finished lesson. */
const oneBadEntry = JSON.stringify([done('a'), { lessonId: 7 }, done('c')])

let store: Record<string, string>
const storedIds = () => (JSON.parse(store[KEY]) as { lessonId: string }[]).map((entry) => entry.lessonId)

beforeEach(() => {
  store = {}
  getItem.mockReset().mockImplementation((key: string) => Promise.resolve(store[key] ?? null))
  setItem.mockReset().mockImplementation((key: string, value: string) => {
    store[key] = value
    return Promise.resolve()
  })
  jest.spyOn(console, 'error').mockImplementation(() => {})
})
afterEach(() => jest.restoreAllMocks())

describe('saveLessonProgress', () => {
  it('writes nothing when the stored list cannot be read', async () => {
    store[KEY] = three
    getItem.mockRejectedValue(new Error('disk'))

    await expect(localProgressStorage.saveLessonProgress('d')).rejects.toThrow('disk')
    expect(setItem).not.toHaveBeenCalled()
  })

  it('keeps the earlier lessons when the second read works', async () => {
    store[KEY] = three
    getItem.mockRejectedValueOnce(new Error('disk'))

    await localProgressStorage.saveLessonProgress('d')
    expect(storedIds()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('copies a damaged text before it writes the new list', async () => {
    store[KEY] = '[{"lessonId":"a"'

    await localProgressStorage.saveLessonProgress('d')
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([COPY_KEY, KEY])
    expect(store[COPY_KEY]).toBe('[{"lessonId":"a"')
    expect(storedIds()).toEqual(['d'])
  })

  it('keeps the valid entries beside a bad one', async () => {
    store[KEY] = oneBadEntry

    await localProgressStorage.saveLessonProgress('d')
    expect(storedIds()).toEqual(['a', 'c', 'd'])
    expect(store[COPY_KEY]).toBe(oneBadEntry)
  })

  it('adds a second damaged text after the first copy, and the same text only once', async () => {
    for (const damaged of ['first {', 'second {', 'second {', 'first {']) {
      store[KEY] = damaged
      await localProgressStorage.saveLessonProgress('d')
    }
    expect(store[COPY_KEY]).toBe('first {\nsecond {')
  })

  it('leaves the original alone when the copy cannot be written', async () => {
    store[KEY] = 'damaged {'
    setItem.mockRejectedValue(new Error('full'))

    await expect(localProgressStorage.saveLessonProgress('d')).rejects.toThrow('full')
    expect(setItem.mock.calls.map(([key]) => key)).toEqual([COPY_KEY])
    expect(store[KEY]).toBe('damaged {')
  })
})

describe('removeLessonProgress', () => {
  it('writes nothing when the stored list cannot be read', async () => {
    store[KEY] = three
    getItem.mockRejectedValue(new Error('disk'))

    await expect(localProgressStorage.removeLessonProgress('a')).rejects.toThrow('disk')
    expect(setItem).not.toHaveBeenCalled()
  })

  it('copies a list with a bad entry, then removes only the asked lesson', async () => {
    store[KEY] = oneBadEntry

    await localProgressStorage.removeLessonProgress('a')
    expect(store[COPY_KEY]).toBe(oneBadEntry)
    expect(storedIds()).toEqual(['c'])
  })
})

describe('clearAll', () => {
  it('removes the damaged copy with the progress', async () => {
    store = { [KEY]: three, [COPY_KEY]: 'damaged {', other: 'kept' }
    ;(AsyncStorage.multiRemove as jest.Mock).mockImplementation((keys: string[]) => {
      keys.forEach((key) => delete store[key])
      return Promise.resolve()
    })

    await localProgressStorage.clearAll()
    expect(store).toEqual({ other: 'kept' })
  })
})

describe('getAll', () => {
  it('gives an empty list when the stored value is not a list', async () => {
    store[KEY] = '{}'
    expect(await localProgressStorage.getAll()).toEqual([])
  })

  it('skips a null entry and gives the good one beside it', async () => {
    store[KEY] = JSON.stringify([null, done('b')])
    expect(await localProgressStorage.getAll()).toEqual([done('b')])
  })
})
