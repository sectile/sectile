import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { fail, ok } from './internal/kernel/foundation.js'

/** Intl.Collator sensitivity vocabulary: which differences make two characters unequal. */
export type TextMatchSensitivity = 'base' | 'accent' | 'case' | 'variant'

/** Where the query must occur in the text. */
export type TextMatchAnchor = 'anywhere' | 'start'

export interface TextMatchOptions {
  /** Defaults to `'accent'`: case-insensitive and accent-sensitive. */
  readonly sensitivity?: TextMatchSensitivity
  /** Defaults to `'anywhere'`. */
  readonly anchor?: TextMatchAnchor
  /** Match a query made only of Hangul initial consonants against the text's initials. Defaults to true. */
  readonly hangulInitials?: boolean
}

export interface TextMatcher {
  /** True when the query is empty or whitespace only; such a matcher accepts every text. */
  readonly empty: boolean
  /** Tests one text. Allocates the folded text, plus two intermediate strings when accents are ignored; O(n + m). */
  test(text: string): boolean
}

const syllableBase = 0xAC00
const syllableLast = 0xD7A3
const medialFinalCount = 21 * 28
const compatibleFirst = 0x3131
const compatibleVowelFirst = 0x314F
const compatibleLast = 0x3163
const standaloneJamoLast = 0x318E

// Compatibility consonants for the 19 initials and the 27 finals of a precomposed syllable.
const initials = [0x3131, 0x3132, 0x3134, 0x3137, 0x3138, 0x3139, 0x3141, 0x3142, 0x3143, 0x3145, 0x3146, 0x3147, 0x3148, 0x3149, 0x314A, 0x314B, 0x314C, 0x314D, 0x314E]
const finals = [0, 0x3131, 0x3132, 0x3133, 0x3134, 0x3135, 0x3136, 0x3137, 0x3139, 0x313A, 0x313B, 0x313C, 0x313D, 0x313E, 0x313F, 0x3140, 0x3141, 0x3142, 0x3144, 0x3145, 0x3146, 0x3147, 0x3148, 0x314A, 0x314B, 0x314C, 0x314D, 0x314E]

// Compound compatibility jamo that a two-set input method composes from two keys: compound, first, second.
const compounds: readonly (readonly [number, number, number])[] = [
  [0x3133, 0x3131, 0x3145], [0x3135, 0x3134, 0x3148], [0x3136, 0x3134, 0x314E],
  [0x313A, 0x3139, 0x3131], [0x313B, 0x3139, 0x3141], [0x313C, 0x3139, 0x3142],
  [0x313D, 0x3139, 0x3145], [0x313E, 0x3139, 0x314C], [0x313F, 0x3139, 0x314D],
  [0x3140, 0x3139, 0x314E], [0x3144, 0x3142, 0x3145],
  [0x3158, 0x3157, 0x314F], [0x3159, 0x3157, 0x3150], [0x315A, 0x3157, 0x3163],
  [0x315D, 0x315C, 0x3153], [0x315E, 0x315C, 0x3154], [0x315F, 0x315C, 0x3163],
  [0x3162, 0x3161, 0x3163],
]

// The two keys of each compound packed as `first << 16 | second`, indexed from the first compatibility
// jamo; 0 marks a single jamo. A flat table keeps the per-code lookup of the matching loop a typed-array read.
const compoundKeys = new Int32Array(compatibleLast - compatibleFirst + 1)
for (const [code, first, second] of compounds) compoundKeys[code - compatibleFirst] = first << 16 | second

// Reused output of one code unit's jamo; a precomposed syllable yields at most five.
const scratch = new Int32Array(5)

function emitCompatible(code: number, at: number): number {
  const pair = code >= compatibleFirst && code <= compatibleLast ? compoundKeys[code - compatibleFirst]! : 0
  if (pair === 0) {
    scratch[at] = code
    return at + 1
  }
  scratch[at] = pair >> 16
  scratch[at + 1] = pair & 0xFFFF
  return at + 2
}

/** Writes the jamo of one code unit into `scratch` and returns their count. */
function jamoOf(code: number): number {
  // Every code unit below the conjoining jamo block is its own single code.
  if (code < 0x1100) {
    scratch[0] = code
    return 1
  }
  if (code >= syllableBase && code <= syllableLast) {
    const index = code - syllableBase
    const final = index % 28
    scratch[0] = initials[(index / medialFinalCount) | 0]!
    const end = emitCompatible(compatibleVowelFirst + (((index % medialFinalCount) / 28) | 0), 1)
    return final === 0 ? end : emitCompatible(finals[final]!, end)
  }
  if (code >= compatibleFirst && code <= compatibleLast) return emitCompatible(code, 0)
  if (code >= 0x1100 && code <= 0x1112) return emitCompatible(initials[code - 0x1100]!, 0)
  if (code >= 0x1161 && code <= 0x1175) return emitCompatible(compatibleVowelFirst + code - 0x1161, 0)
  if (code >= 0x11A8 && code <= 0x11C2) return emitCompatible(finals[code - 0x11A7]!, 0)
  scratch[0] = code
  return 1
}

/** The initial of one code unit, `-1` for whitespace, or the code unit itself. */
function initialOf(code: number): number {
  if (isSpace(code)) return -1
  if (code >= syllableBase && code <= syllableLast) return initials[((code - syllableBase) / medialFinalCount) | 0]!
  if (code >= 0x1100 && code <= 0x1112) return initials[code - 0x1100]!
  return code
}

function isSpace(code: number): boolean {
  return code === 0x20 || (code >= 0x09 && code <= 0x0D) || code === 0xA0 || code === 0x1680
    || (code >= 0x2000 && code <= 0x200A) || code === 0x2028 || code === 0x2029 || code === 0x202F
    || code === 0x205F || code === 0x3000 || code === 0xFEFF
}

function isStandaloneJamo(code: number): boolean {
  return (code >= compatibleFirst && code <= standaloneJamoLast) || (code >= 0x1100 && code <= 0x11FF)
}

function failureTable(pattern: Int32Array): Int32Array {
  const table = new Int32Array(pattern.length)
  for (let index = 1, length = 0; index < pattern.length;) {
    if (pattern[index] === pattern[length]) table[index++] = ++length
    else if (length > 0) length = table[length - 1]!
    else table[index++] = 0
  }
  return table
}

interface StreamPattern {
  readonly codes: Int32Array
  readonly failure: Int32Array
}

function streamPattern(codes: readonly number[]): StreamPattern {
  const array = Int32Array.from(codes)
  return { codes: array, failure: failureTable(array) }
}

/** Advances a Knuth–Morris–Pratt scan by one generated code; returns the new matched length. */
function advance(pattern: StreamPattern, matched: number, code: number): number {
  const codes = pattern.codes
  while (matched > 0 && codes[matched] !== code) matched = pattern.failure[matched - 1]!
  return codes[matched] === code ? matched + 1 : 0
}

function matchJamo(text: string, pattern: StreamPattern, anchored: boolean): boolean {
  const { codes, failure } = pattern
  const length = codes.length
  let matched = 0
  for (let index = 0; index < text.length; index++) {
    const count = jamoOf(text.charCodeAt(index))
    for (let offset = 0; offset < count; offset++) {
      const code = scratch[offset]!
      if (anchored) {
        if (codes[matched] !== code) return false
        matched++
      } else {
        // The Knuth–Morris–Pratt step of `advance`, over locals.
        while (matched > 0 && codes[matched] !== code) matched = failure[matched - 1]!
        if (codes[matched] === code) matched++
      }
      if (matched === length) return true
    }
  }
  return false
}

function matchInitials(text: string, pattern: StreamPattern, anchored: boolean): boolean {
  const length = pattern.codes.length
  let matched = 0
  for (let index = 0; index < text.length; index++) {
    const code = initialOf(text.charCodeAt(index))
    if (code < 0) continue
    if (anchored) {
      if (pattern.codes[matched] !== code) return false
      matched++
    } else {
      matched = advance(pattern, matched, code)
    }
    if (matched === length) return true
  }
  return false
}

// Combining diacritical blocks only: `\p{M}` would also erase Indic and Thai vowel signs, which
// `Intl.Collator` keeps distinct at base sensitivity.
const marks = /[̀-ͯ᪰-᫿᷀-᷿⃐-⃿︠-︯]/gu
const sensitivities: readonly TextMatchSensitivity[] = ['base', 'accent', 'case', 'variant']
const anchors: readonly TextMatchAnchor[] = ['anywhere', 'start']

function createFold(sensitivity: TextMatchSensitivity): (text: string) => string {
  const ignoresCase = sensitivity === 'base' || sensitivity === 'accent'
  const ignoresAccents = sensitivity === 'base' || sensitivity === 'case'
  return text => {
    let value = text.normalize('NFC')
    // Conjoining jamo are letters, not marks, so recomposition keeps Hangul syllables whole.
    if (ignoresAccents) value = value.normalize('NFD').replace(marks, '').normalize('NFC')
    // Locale-independent case folding keeps server and browser results equal.
    return ignoresCase ? value.toLowerCase() : value
  }
}

/**
 * -1 when the text needs the full fold; otherwise bit 1 marks ASCII capitals and bit 2 Hangul. Below
 * U+00C0 no code unit decomposes, composes, or carries a combining mark, and only A–Z change case;
 * precomposed syllables and compatibility jamo are NFC, caseless, and survive the accent fold's
 * NFD/NFC round trip, so text made only of these folds to itself apart from ASCII case.
 */
function classify(text: string): number {
  let classes = 0
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code < 0xC0) classes |= code >= 0x41 && code <= 0x5A ? 1 : 0
    else if ((code >= syllableBase && code <= syllableLast) || (code >= compatibleFirst && code <= standaloneJamoLast)) classes |= 2
    else return -1
  }
  return classes
}

/** The jamo pattern for composing input, or null when the query is not syllable-led. */
function composingPattern(query: string): StreamPattern | null {
  let syllable = false
  for (let index = 0; index < query.length; index++) {
    const code = query.charCodeAt(index)
    if (code >= syllableBase && code <= syllableLast) syllable = true
    else if (isStandaloneJamo(code) && index < query.length - 1) return null
  }
  // A query with no syllable still composes when a standalone jamo follows other text (`3ㄷ`, `iphone ㅋ`).
  if (isStandaloneJamo(query.charCodeAt(0)) || (!syllable && !isStandaloneJamo(query.charCodeAt(query.length - 1)))) return null
  const codes: number[] = []
  for (let index = 0; index < query.length; index++) {
    const count = jamoOf(query.charCodeAt(index))
    for (let offset = 0; offset < count; offset++) codes.push(scratch[offset]!)
  }
  return streamPattern(codes)
}

/** The initials pattern, or null unless the query is only Hangul initial consonants and spaces. */
function initialsPattern(query: string): StreamPattern | null {
  const codes: number[] = []
  for (let index = 0; index < query.length; index++) {
    const code = query.charCodeAt(index)
    if (isSpace(code)) continue
    if (code >= 0x1100 && code <= 0x1112) codes.push(initials[code - 0x1100]!)
    else if (initials.includes(code)) codes.push(code)
    else return null
  }
  return codes.length === 0 ? null : streamPattern(codes)
}

const everything: TextMatcher = Object.freeze({ empty: true, test: () => true })

/**
 * Compiles a query into a matcher shared by every Sectile search surface. A plain substring (or
 * prefix) of the folded text matches first. After a miss, a Hangul query also matches while an
 * input method is still composing its last syllable (`강ㄴ` matches `강남`), and a query made only
 * of initial consonants matches the text's initials ignoring spaces (`ㄱㄴ` matches `강남`).
 */
export function createTextMatcher(query: string, options?: TextMatchOptions): TextMatcher {
  return unwrap(tryCreateTextMatcher(query, options))
}

export function tryCreateTextMatcher(query: string, options: TextMatchOptions = {}): Result<TextMatcher> {
  if (typeof query !== 'string') return fail('construction', 'invalid-text-match-query', 'Text match query must be a string.')
  if (typeof options !== 'object' || options === null || Array.isArray(options)) {
    return fail('construction', 'invalid-text-match-options', 'Text match options must be an object.')
  }
  const sensitivity = options.sensitivity ?? 'accent'
  const anchor = options.anchor ?? 'anywhere'
  const hangulInitials = options.hangulInitials ?? true
  if (!sensitivities.includes(sensitivity) || !anchors.includes(anchor) || typeof hangulInitials !== 'boolean') {
    return fail('construction', 'invalid-text-match-options', 'Text match options take a Collator sensitivity, an anchor of anywhere or start, and a boolean hangulInitials.')
  }
  const fold = createFold(sensitivity)
  const ignoresCase = sensitivity === 'base' || sensitivity === 'accent'
  const term = fold(query).trim()
  if (term === '') return ok(everything)
  const anchored = anchor === 'start'
  const composing = composingPattern(term)
  const initialsOnly = hangulInitials ? initialsPattern(term) : null
  return ok(Object.freeze({
    empty: false,
    test(text: string): boolean {
      const classes = classify(text)
      const value = classes < 0 ? fold(text) : ignoresCase && classes & 1 ? text.toLowerCase() : text
      if (anchored ? value.startsWith(term) : value.includes(term)) return true
      // Both Hangul patterns hold a Hangul jamo, which text classified without Hangul cannot produce;
      // -1 keeps every bit set.
      if ((classes & 2) === 0) return false
      if (composing !== null && matchJamo(value, composing, anchored)) return true
      return initialsOnly !== null && matchInitials(value, initialsOnly, anchored)
    },
  }))
}
