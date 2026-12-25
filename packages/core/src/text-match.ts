import { unwrap } from './result.js'
import type { Result } from './shared.js'
import { fail, ok } from './internal/kernel/foundation.js'
import {
  compatibleFirst,
  initialOf,
  initialsOf,
  isStandaloneJamo,
  jamo,
  jamoOf,
  standaloneJamoLast,
  syllableFirst,
  syllableLast,
} from './internal/kernel/hangul.js'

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
      const code = jamo[offset]!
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
// Small letters that a capital does not lead back to: the sigma at the end of a word, and the micro sign.
const variants = /[ςµ]/gu
const sensitivities: readonly TextMatchSensitivity[] = ['base', 'accent', 'case', 'variant']
const anchors: readonly TextMatchAnchor[] = ['anywhere', 'start']

function createFold(sensitivity: TextMatchSensitivity): (text: string) => string {
  const ignoresCase = sensitivity === 'base' || sensitivity === 'accent'
  const ignoresAccents = sensitivity === 'base' || sensitivity === 'case'
  return text => {
    // Locale-independent case folding keeps server and browser results equal. Some capitals become a letter with a
    // mark beside it, so it comes before the marks are dropped or joined with their letters.
    let value = ignoresCase ? text.toLowerCase().replace(variants, letter => letter === 'ς' ? 'σ' : 'μ') : text
    if (ignoresAccents) value = value.normalize('NFD').replace(marks, '')
    // Conjoining jamo are letters, not marks, so recomposition keeps Hangul syllables whole.
    return value.normalize('NFC')
  }
}

/**
 * -1 when the text needs the full fold; otherwise bit 1 marks ASCII capitals and bit 2 Hangul. Below
 * U+00C0 no code unit decomposes, composes, or carries a combining mark, and only A–Z and the micro sign
 * change with case; precomposed syllables and compatibility jamo are NFC, caseless, and survive the accent
 * fold's NFD/NFC round trip, so text made only of these folds to itself apart from ASCII case.
 */
function classify(text: string): number {
  let classes = 0
  for (let index = 0; index < text.length; index++) {
    const code = text.charCodeAt(index)
    if (code < 0xC0 && code !== 0xB5) classes |= code >= 0x41 && code <= 0x5A ? 1 : 0
    else if ((code >= syllableFirst && code <= syllableLast) || (code >= compatibleFirst && code <= standaloneJamoLast)) classes |= 2
    else return -1
  }
  return classes
}

/** The jamo pattern for composing input, or null when the query is not syllable-led. */
function composingPattern(query: string): StreamPattern | null {
  let syllable = false
  for (let index = 0; index < query.length; index++) {
    const code = query.charCodeAt(index)
    if (code >= syllableFirst && code <= syllableLast) syllable = true
    else if (isStandaloneJamo(code) && index < query.length - 1) return null
  }
  // A query with no syllable still composes when a standalone jamo follows other text (`3ㄷ`, `iphone ㅋ`).
  if (isStandaloneJamo(query.charCodeAt(0)) || (!syllable && !isStandaloneJamo(query.charCodeAt(query.length - 1)))) return null
  const codes: number[] = []
  for (let index = 0; index < query.length; index++) {
    const count = jamoOf(query.charCodeAt(index))
    for (let offset = 0; offset < count; offset++) codes.push(jamo[offset]!)
  }
  return streamPattern(codes)
}

/** The initials pattern, or null unless the query is only Hangul initial consonants and spaces. */
function initialsPattern(query: string): StreamPattern | null {
  const codes = initialsOf(query)
  return codes === null ? null : streamPattern(codes)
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
