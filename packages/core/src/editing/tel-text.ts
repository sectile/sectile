import { digitValue } from '../internal/kernel/digit.js'
import { failResult, okResult } from '../result.js'
import type { Result } from '../shared.js'

export type TelTextIssue = 'empty' | 'invalid-characters' | 'too-short' | 'too-long'
export type TelTextErrorCode = TelTextIssue | 'invalid-options'

export interface TelTextOptions {
  /** Fewest digits a canonical value carries; default 3. */
  readonly minDigits?: number
  /** Most digits a canonical value carries; default 15, the E.164 ceiling. */
  readonly maxDigits?: number
  /** Longest input scanned, in UTF-16 code units; longer input is rejected unread. Default 64. */
  readonly maxCodeUnits?: number
}

/** The two policies a telephone field accepts: how typed text becomes a canonical value and how a value is displayed. */
export interface TelFieldPolicies {
  /** The canonical value of typed text, or null when the text is not a number. Defaults to Core `normalizeTelText`. */
  readonly parse?: (text: string) => string | null
  /** The displayed text of a canonical value. Defaults to the value itself. */
  readonly format?: (value: string) => string
}

/**
 * Normalize typed telephone text to its canonical form: an optional leading plus followed by ASCII digits.
 * ASCII, fullwidth and Arabic-Indic digits, a leading `+` or `＋`, and common separators with their fullwidth forms are accepted; the first violation in
 * scan order is reported. The text is read once and never longer than `maxCodeUnits`. Country calling codes,
 * trunk prefixes and national grouping are not known here; a region-aware policy owns them.
 */
export function normalizeTelText(text: string, options: TelTextOptions = {}): Result<string, TelTextErrorCode> {
  const { minDigits = 3, maxDigits = 15, maxCodeUnits = 64 } = options
  if (!Number.isSafeInteger(minDigits) || minDigits < 1 || !Number.isSafeInteger(maxDigits) || maxDigits < minDigits
    || !Number.isSafeInteger(maxCodeUnits) || maxCodeUnits < 1) {
    return failResult('construction', 'invalid-options', 'Telephone text bounds must be positive integers with minDigits not above maxDigits.')
  }
  if (typeof text !== 'string') return failResult('construction', 'invalid-characters', 'Telephone text must be a string.')
  const length = text.length
  if (length === 0) return failResult('construction', 'empty', 'Telephone text is empty.')
  if (length > maxCodeUnits) return failResult('resource-rejection', 'too-long', 'Telephone text exceeds the supported code-unit ceiling.', { length, maxCodeUnits })
  let digits = ''
  let count = 0
  let plus = false
  for (let index = 0; index < length; index++) {
    const unit = text.charCodeAt(index)
    const digit = digitValue(unit)
    if (digit >= 0) {
      if (count === maxDigits) return failResult('construction', 'too-long', 'Telephone text has more digits than allowed.', { maxDigits })
      digits += digit
      count += 1
    } else if (unit === 43 || unit === 0xff0b) {
      if (plus || count > 0) return failResult('construction', 'invalid-characters', 'A plus sign may only lead the telephone number.', { index })
      plus = true
    } else if (!isSeparator(unit)) {
      return failResult('construction', 'invalid-characters', 'Telephone text contains an unsupported character.', { index })
    }
  }
  if (count < minDigits) return failResult('construction', 'too-short', 'Telephone text has fewer digits than required.', { minDigits })
  return okResult(plus ? `+${digits}` : digits)
}

/**
 * The separators a person types, and their fullwidth forms from a Japanese or Chinese IME: spaces, hyphens, minus sign, dot, slash, parentheses and the
 * prolonged sound mark. The invisible marks of the writing direction come with a copied number.
 */
function isSeparator(unit: number): boolean {
  return unit === 32 || unit === 160 || unit === 45 || unit === 46 || unit === 40 || unit === 41 || unit === 47
    || unit >= 0x2010 && unit <= 0x2015
    || unit === 0x2009 || unit === 0x202f || unit === 0x2212
    || unit === 0x3000 || unit === 0x30fc
    || unit >= 0xff08 && unit <= 0xff09 || unit === 0xff0d || unit === 0xff0e || unit === 0xff0f
    || unit === 0x61c || unit === 0x200e || unit === 0x200f || unit >= 0x202a && unit <= 0x202e || unit >= 0x2066 && unit <= 0x2069
}
