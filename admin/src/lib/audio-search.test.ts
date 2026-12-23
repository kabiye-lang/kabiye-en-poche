import { describe, expect, it } from 'vitest'

import { audioSearchFilter } from './audio-search'

describe('audioSearchFilter', () => {
  it.each(['NFC', 'NFD'])(
    'searches the name, the key and the tags for a term with a comma and brackets, in %s',
    (form) => {
      expect(audioSearchFilter(' kéɖè, (a) '.normalize(form))).toBe(
        String.raw`name.ilike."%kéɖè, (a)%",kbp_key.ilike."%keɖe a%",tags.cs."{\"kéɖè, (a)\"}"`.normalize('NFC')
      )
    }
  )

  it.each([
    ['50%', String.raw`name.ilike."%50\\%%",tags.cs."{\"50%\"}"`],
    ['"q"', String.raw`name.ilike."%\"q\"%",kbp_key.ilike."%q%",tags.cs."{\"\\\"q\\\"\"}"`],
  ])('escapes %s', (term, expected) => {
    expect(audioSearchFilter(term)).toBe(expected)
  })
})
