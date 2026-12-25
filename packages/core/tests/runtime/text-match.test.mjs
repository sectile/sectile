import assert from 'node:assert/strict'
import test from 'node:test'
import { createTextMatcher, tryCreateTextMatcher } from '../../.verification-dist/text-match.js'

const matches = (query, text, options) => createTextMatcher(query, options).test(text)

test('plain matching folds case without the host locale and keeps accents by default', () => {
  assert.equal(matches('ALP', 'alpha'), true)
  assert.equal(matches('alp', 'ALPHA'), true)
  assert.equal(matches('İ', 'i̇stanbul'), true)
  assert.equal(matches('cafe', 'Café'), false)
  assert.equal(matches('pha', 'alpha', { anchor: 'start' }), false)
  assert.equal(matches('alp', 'alpha', { anchor: 'start' }), true)
})

test('a word in capitals finds the word in small letters, also where a capital is two characters', () => {
  for (const word of ['ẖnmw', 'ΐχνος', 'ΰδωρ', 'ǰani', 'οδος', 'ΣΊΣΥΦΟΣ', 'µg', 'μg', 'İzmir']) {
    for (const other of [word.toUpperCase(), word.toLowerCase(), word.normalize('NFD')]) {
      assert.equal(matches(word, other), true, `${word} in ${other}`)
      assert.equal(matches(other, word), true, `${other} in ${word}`)
      assert.equal(matches(other, `A${word}b`, { sensitivity: 'base' }), true, `${other} in A${word}b`)
    }
  }
  // The dotless letter and the sharp s stay letters of their own, as in `Intl.Collator`.
  assert.equal(matches('ısı', 'ISI'), false)
  assert.equal(matches('strasse', 'Straße'), false)
})

test('sensitivity follows the Intl.Collator vocabulary', () => {
  assert.equal(matches('cafe', 'Café', { sensitivity: 'base' }), true)
  assert.equal(matches('CAFE', 'café', { sensitivity: 'case' }), false)
  assert.equal(matches('Cafe', 'Café', { sensitivity: 'case' }), true)
  assert.equal(matches('cafe', 'Café', { sensitivity: 'variant' }), false)
  assert.equal(matches('Caf', 'Café', { sensitivity: 'variant' }), true)
  // Removing accents keeps Hangul syllables whole.
  assert.equal(matches('강남', '강남역', { sensitivity: 'base' }), true)
  // Indic and Thai vowel signs are letters of the script; only combining diacritics are folded.
  assert.equal(matches('कु', 'की', { sensitivity: 'base' }), false)
  assert.equal(matches('กิ', 'กู', { sensitivity: 'case' }), false)
  assert.equal(matches('कि', 'कि', { sensitivity: 'base' }), true)
})

test('an empty or whitespace-only query accepts every text', () => {
  const matcher = createTextMatcher('  \t ')
  assert.equal(matcher.empty, true)
  assert.equal(matcher.test(''), true)
  assert.equal(matcher.test('anything'), true)
  assert.equal(createTextMatcher('a').empty, false)
})

test('a query of initial consonants matches the text initials ignoring spaces', () => {
  assert.equal(matches('ㄱㄴ', '강남'), true)
  assert.equal(matches('ㄱ ㄴ', '강 남역'), true)
  assert.equal(matches('ㄴㅇ', '강남역'), true)
  assert.equal(matches('ㄴㅇ', '강남역', { anchor: 'start' }), false)
  assert.equal(matches('ㄱㄴ', '강남역', { anchor: 'start' }), true)
  // Conjoining initials normalize to their compatibility forms.
  assert.equal(matches('ᄀᄂ', '강남'), true)
  assert.equal(matches('ㄱㄴ', '강남', { hangulInitials: false }), false)
  assert.equal(matches('ᄀᄌ', '검증'.normalize('NFD')), true)
  assert.equal(matches('ㄲㅊ', '까치'), true)
  assert.equal(matches('ㄱㅊ', '까치'), false)
  assert.equal(matches('ㄱㅎ', '검증 환경'), false)
  assert.equal(matches('ㄷ', 'Deployment'), false)
  assert.equal(matches('겸징', '검증'), false)
  // A compound final is not an initial consonant.
  assert.equal(matches('ㄳ', '각시'), false)
})

test('composing input matches while the last syllable is still being typed', () => {
  assert.equal(matches('강ㄴ', '강남'), true)
  assert.equal(matches('간', '가나다'), true)
  assert.equal(matches('고', '과일'), true)
  assert.equal(matches('값', '갑시다'), true)
  assert.equal(matches('읽', '일곱'), true)
  assert.equal(matches('갋', '갈비'), true)
  assert.equal(matches('강나', '강남', { anchor: 'start' }), true)
  assert.equal(matches('남', '강남', { anchor: 'start' }), false)
})

test('composing input matches when only the last character is a standalone jamo after non-syllable text', () => {
  assert.equal(matches('3ㄷ', '3단지'), true)
  assert.equal(matches('iphone ㅋ', 'iPhone 케이스'), true)
  assert.equal(matches('3ㄷ', '3가지'), false)
  // A query that starts with a jamo stays an initials or plain query.
  assert.equal(matches('ㄷ', '3단지'), true)
})

test('standalone jamo before a syllable never extend across syllable boundaries', () => {
  assert.equal(matches('ㄱ남', '각남'), false)
  assert.equal(matches('ㄱ남', '역남'), false)
  assert.equal(matches('ㄹㄱ', '닭고기'), false)
  assert.equal(matches('ㅏ', '가나다'), false)
  assert.equal(matches('ㅏ', 'ㅏ'), true)
})

test('text compared without normalization matches exactly as fully folded text does', () => {
  // U+FFFF folds to itself and appears in no query, but sends the text through every normalization step.
  const folded = text => `${text}￿`
  const sensitivities = ['base', 'accent', 'case', 'variant']
  for (let code = 0; code < 0x10000; code++) {
    if (!(code < 0xC0 || (code >= 0x3131 && code <= 0x318E) || (code >= 0xAC00 && code <= 0xD7A3))) continue
    const unit = String.fromCharCode(code)
    for (const sensitivity of sensitivities) {
      const matcher = createTextMatcher(unit, { sensitivity })
      for (const text of [unit, `A${unit}b`]) assert.equal(matcher.test(text), matcher.test(folded(text)), `${code} ${sensitivity}`)
    }
  }
  const letters = 'aZ09 - µ가강남맛집읽ㄱㄴㅁㅈㄳㅏㅘㆎ'
  let state = 7
  const next = limit => (state = (state * 48271) % 0x7fffffff) % limit
  const sample = length => Array.from({ length }, () => letters[next(letters.length)]).join('')
  for (let round = 0; round < 2_000; round++) {
    const query = sample(1 + next(3))
    const text = sample(next(10))
    for (const sensitivity of sensitivities) {
      for (const anchor of ['anywhere', 'start']) {
        const matcher = createTextMatcher(query, { sensitivity, anchor })
        assert.equal(matcher.test(text), matcher.test(folded(text)), JSON.stringify({ query, text, sensitivity, anchor }))
      }
    }
  }
})

test('rejects malformed queries and options', () => {
  assert.equal(tryCreateTextMatcher(1).ok, false)
  assert.equal(tryCreateTextMatcher('a', null).ok, false)
  assert.equal(tryCreateTextMatcher('a', []).ok, false)
  assert.equal(tryCreateTextMatcher('a', { sensitivity: 'loose' }).ok, false)
  assert.equal(tryCreateTextMatcher('a', { anchor: 'end' }).ok, false)
  assert.equal(tryCreateTextMatcher('a', { hangulInitials: 'yes' }).ok, false)
  assert.throws(() => createTextMatcher('a', { anchor: 'end' }))
})

// Two-set (dubeolsik) composition of a key sequence, used to produce every state an input
// method shows while a word is typed.
const initialKeys = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
const medialKeys = 'ㅏㅐㅑㅒㅓㅔㅕㅖㅗㅘㅙㅚㅛㅜㅝㅞㅟㅠㅡㅢㅣ'
const finalKeys = ['', 'ㄱ', 'ㄲ', 'ㄳ', 'ㄴ', 'ㄵ', 'ㄶ', 'ㄷ', 'ㄹ', 'ㄺ', 'ㄻ', 'ㄼ', 'ㄽ', 'ㄾ', 'ㄿ', 'ㅀ', 'ㅁ', 'ㅂ', 'ㅄ', 'ㅅ', 'ㅆ', 'ㅇ', 'ㅈ', 'ㅊ', 'ㅋ', 'ㅌ', 'ㅍ', 'ㅎ']
const pairs = {
  ㄳ: 'ㄱㅅ', ㄵ: 'ㄴㅈ', ㄶ: 'ㄴㅎ', ㄺ: 'ㄹㄱ', ㄻ: 'ㄹㅁ', ㄼ: 'ㄹㅂ', ㄽ: 'ㄹㅅ', ㄾ: 'ㄹㅌ', ㄿ: 'ㄹㅍ', ㅀ: 'ㄹㅎ', ㅄ: 'ㅂㅅ',
  ㅘ: 'ㅗㅏ', ㅙ: 'ㅗㅐ', ㅚ: 'ㅗㅣ', ㅝ: 'ㅜㅓ', ㅞ: 'ㅜㅔ', ㅟ: 'ㅜㅣ', ㅢ: 'ㅡㅣ',
}
const joined = Object.fromEntries(Object.entries(pairs).map(([compound, parts]) => [parts, compound]))
const isVowel = key => medialKeys.includes(key)
const syllable = ({ l, v, t }) => {
  if (v === undefined) return l
  if (l === undefined) return v
  return String.fromCharCode(0xAC00 + (initialKeys.indexOf(l) * 21 + medialKeys.indexOf(v)) * 28 + Math.max(0, finalKeys.indexOf(t ?? '')))
}
const keysOf = word => [...word].flatMap(character => {
  const index = character.charCodeAt(0) - 0xAC00
  const parts = [initialKeys[Math.floor(index / 588)], medialKeys[Math.floor((index % 588) / 28)], finalKeys[index % 28]]
  return parts.flatMap(part => [...(pairs[part] ?? part)])
})
const compose = keys => {
  const done = []
  let current = null
  for (const key of keys) {
    if (!isVowel(key)) {
      if (current?.v !== undefined && current.l !== undefined && current.t === undefined && finalKeys.includes(key)) current.t = key
      else if (current?.t !== undefined && joined[current.t + key]) current.t = joined[current.t + key]
      else {
        if (current) done.push(syllable(current))
        current = { l: key }
      }
    } else if (current?.l !== undefined && current.v === undefined) current.v = key
    else if (current?.v !== undefined && current.t === undefined && joined[current.v + key]) current.v = joined[current.v + key]
    else if (current?.t !== undefined) {
      const parts = pairs[current.t]
      const moved = parts ? parts[1] : current.t
      current.t = parts ? parts[0] : undefined
      done.push(syllable(current))
      current = { l: moved, v: key }
    } else {
      if (current) done.push(syllable(current))
      current = { v: key }
    }
  }
  return done.join('') + (current ? syllable(current) : '')
}

const words = ['강남', '갑시다', '일곱', '갈비', '닭고기', '과일', '읽기', '없다', '많이', '앉아', '외국어', '의자', '원숭이', '뛰어', '삶은', '핥다', '값어치', '괜찮아', '서울역', '한국어', '왜냐하면', '꿇어', '넓이', '훑어', '읊조리다', '돐잔치', '웬일']

test('every intermediate input state of a typed word matches the word', () => {
  for (const word of words) {
    const keys = keysOf(word)
    assert.equal(compose(keys), word, `composer reproduces ${word}`)
    for (let length = 1; length <= keys.length; length++) {
      const state = compose(keys.slice(0, length))
      assert.equal(matches(state, `x ${word} y`), true, `${state} while typing ${word}`)
    }
  }
})

// The search helper Opus shipped before this matcher; every pair it accepted must still match.
function previousMatch(text, query) {
  const initials = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ'
  const toInitials = value => value.replace(/[ᄀ-ᄒ가-힣]/gu, character => {
    const code = character.charCodeAt(0)
    return initials[code < 0xAC00 ? code - 0x1100 : Math.floor((code - 0xAC00) / 588)]
  })
  const term = query.trim().normalize('NFC').toLowerCase()
  if (!term) return true
  const value = text.normalize('NFC').toLowerCase()
  if (value.includes(term)) return true
  const compact = term.replace(/\s+/gu, '')
  return new RegExp(`^[${initials}\\u1100-\\u1112]+$`, 'u').test(compact)
    && toInitials(value.replace(/\s+/gu, '')).includes(toInitials(compact))
}

test('accepts every pair the previous Opus search helper accepted', () => {
  const texts = [...words, 'Alpha Beta', 'Gamma', '서울 특별시', '부산 광역시', 'Data Grid 데이터', 'İstanbul', '가나다라마바사']
  const queries = new Set(['', ' ', 'a', 'AL', 'beta', 'ㅅㅇ', 'ㅅ ㅇ', 'ㄷㅇㅌ', '서울', '데이', 'ㄱ', 'ㄴ', 'ta', '광역'])
  for (const word of words) for (let end = 1; end <= word.length; end++) queries.add(word.slice(0, end))
  for (const query of queries) {
    const matcher = createTextMatcher(query)
    for (const text of texts) {
      if (previousMatch(text, query)) assert.equal(matcher.test(text), true, `${query} in ${text}`)
    }
  }
})
