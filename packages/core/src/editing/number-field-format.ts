import { digitValue } from '../internal/kernel/digit.js'
import { fail, ok } from '../internal/kernel/foundation.js'
import { unwrap } from '../result.js'
import type { Result } from '../shared.js'

/** The texts of a number field, such as those of a locale. Every value here is plain decimal text, such as `-1234.5`. */
export interface NumberFieldFormat {
  /** The value while nobody edits it, such as `₩1,234,567`. */
  format(value: string): string
  /** The value while it is edited, with every digit it has. `read` must give the same value back. */
  edit(value: string): string
  /**
   * A typed, pasted or shown text with its numbers as plain decimals, also inside an expression. Null when a number in
   * it is not written in this format, such as one with a misplaced group separator. Any other text comes back, also one
   * without a number, for the evaluator to judge.
   */
  read(text: string): string | null
}

/**
 * How a field shows a number, in the options of `Intl.NumberFormat`. Notations that shorten a number and the styles that
 * count it in another unit are left out: their text does not stand for the value that is edited.
 */
export interface NumberFieldFormatOptions extends Omit<
  Intl.NumberFormatOptions, 'localeMatcher' | 'style' | 'notation' | 'compactDisplay' | 'unit' | 'unitDisplay'
> {
  readonly locale: string
  readonly style?: 'decimal' | 'currency' | undefined
}

/** What surrounds the digits of an amount, such as `₩`, or `($` and `)` for a negative one. */
interface Affix { readonly prefix: string; readonly suffix: string; readonly negative: boolean }
interface Reader {
  readonly affixes: readonly Affix[]
  readonly numbers: RegExp
  /** One number and nothing else. */
  readonly number: RegExp
  readonly decimals: RegExp
}

const limits = ['maximumFractionDigits', 'minimumSignificantDigits', 'maximumSignificantDigits', 'roundingIncrement'] as const
/** An amount for each plural form that a currency name can take, also after a fraction. */
const samples = [0, 1, 2, 3, 6, 7, 11, 100, 1000000, 0.1, 0.2, 1.5] as const
/** The digits a double keeps of any decimal. */
const exactDigits = 15
/** The digits before the separator that every double can have. An engine shows a longer number as infinite. */
const finiteDigits = 308

export function createNumberFieldFormat(options: NumberFieldFormatOptions): NumberFieldFormat {
  return unwrap(tryCreateNumberFieldFormat(options))
}

/**
 * The texts of a number field in the number format of a locale. A value shows every digit it has after the separator,
 * unless an option limits or rounds them. Reading takes the separators, digits and currency of the same format.
 */
export function tryCreateNumberFieldFormat(options: NumberFieldFormatOptions): Result<NumberFieldFormat> {
  if (typeof options !== 'object' || options === null || typeof options.locale !== 'string' || options.locale === '') {
    return reject('Number field format requires a locale.')
  }
  const { locale, ...rest } = options, intl = rest as Intl.NumberFormatOptions
  if (intl.style !== undefined && intl.style !== 'decimal' && intl.style !== 'currency') return reject('Number field format style must be decimal or currency.')
  if (intl.notation !== undefined && intl.notation !== 'standard') return reject('Number field format notation must be standard.')
  try {
    return ok(Object.freeze(new LocaleNumberFormat(locale, intl)))
  } catch (error) {
    return reject(error instanceof Error ? error.message : String(error))
  }
}

function reject(message: string): Result<never> {
  return fail('construction', 'invalid-number-field-format', message)
}

class LocaleNumberFormat implements NumberFieldFormat {
  readonly #locale: string
  readonly #options: Intl.NumberFormatOptions
  readonly #shown: Intl.NumberFormat
  /** How many digits after the separator `#shown` keeps, or null when the options decide which digits show. */
  readonly #fraction: number | null
  /** How many digits stand before the separator at least, where zeros fill them up. */
  readonly #minimumInteger: number
  /** Formatters for values with more digits than that, by their number of digits. */
  readonly #longer = new Map<number, Intl.NumberFormat>()
  /** Numbers in the same signs and currency with groups and one digit after the separator. */
  readonly #sample: Intl.NumberFormat
  /** The digits of the locale from zero, or null when they are those of ASCII. */
  readonly #digits: readonly string[] | null
  readonly #decimal: string
  readonly #group: string
  #reader: Reader | undefined

  public constructor(locale: string, options: Intl.NumberFormatOptions) {
    this.#locale = locale
    this.#options = options
    this.#shown = new Intl.NumberFormat(locale, options)
    const resolved = this.#shown.resolvedOptions()
    this.#minimumInteger = resolved.minimumIntegerDigits
    this.#fraction = limits.some((name) => (options as Readonly<Record<string, unknown>>)[name] !== undefined)
      ? null
      : resolved.maximumFractionDigits ?? 0
    const { style, currency, currencyDisplay, currencySign, signDisplay, numberingSystem } = options as Readonly<Record<string, string | undefined>>
    this.#sample = new Intl.NumberFormat(locale, {
      style, currency, currencyDisplay, currencySign, signDisplay, numberingSystem,
      useGrouping: true, minimumFractionDigits: 1, maximumFractionDigits: 1,
    } as Intl.NumberFormatOptions)
    const parts = this.#sample.formatToParts(1234567890.5)
    const digits = Array.from(parts.filter(({ type }) => type === 'integer').map(({ value }) => value).join(''))
    this.#digits = digits.join('') === '1234567890' ? null : [digits[9]!, ...digits.slice(0, 9)]
    this.#decimal = parts.find(({ type }) => type === 'decimal')?.value ?? '.'
    this.#group = this.#fold(parts.find(({ type }) => type === 'group')?.value ?? '')
  }

  public format(value: string): string {
    const match = /^-?0*(\d+)(?:\.(\d+))?$/u.exec(value)
    if (match === null) return value
    if (match[1]!.length > finiteDigits) return this.edit(value)
    const fraction = match[2]?.length ?? 0
    let formatter: Intl.NumberFormat | undefined = this.#shown
    if (this.#fraction !== null && fraction > this.#fraction) {
      formatter = this.#longer.get(fraction)
      // An engine has a limit of digits. Beyond it the text that is edited shows, not another number.
      if (formatter === undefined) try {
        this.#longer.set(fraction, formatter = new Intl.NumberFormat(this.#locale, { ...this.#options, maximumFractionDigits: fraction }))
      } catch { return this.edit(value) }
    }
    if (match[1]!.length + fraction <= exactDigits) return formatter.format(Number(value))
    // An older engine reads a longer text as a double and would show another amount.
    return readsDecimalText() ? formatter.format(value as unknown as number) : this.edit(value)
  }

  public edit(value: string): string {
    const digits = this.#digits, text = value.replace('.', () => this.#decimal)
    return digits === null ? text : text.replace(/\d/gu, (digit) => digits[Number(digit)]!)
  }

  public read(text: string): string | null {
    const { affixes, numbers, number: single, decimals } = this.#reader ??= this.#createReader()
    const group = this.#group
    // Arabic keyboards have separators of their own, which stand for those of the locale.
    let source = this.#fold(text.replace(/[\u066b\u066c]/gu, (mark) => mark === '\u066b' ? this.#decimal : group)).trim()
    const affix = affixes.find(({ prefix, suffix }) => source.length > prefix.length + suffix.length
      && source.startsWith(prefix) && source.endsWith(suffix))
    if (affix !== undefined) {
      const amount = source.slice(affix.prefix.length, source.length - affix.suffix.length).trim()
      // Parentheses around a calculation do not tell whether they turn its sign, so they are read around an amount alone.
      if (affix.negative && affix.prefix.includes('(') && !single.test(amount)) return null
      source = `${affix.negative ? '-' : ''}${amount}`
    }
    let readable = true
    const plain = source.replace(numbers, (number) => {
      const end = number.search(decimals), whole = end < 0 ? number : number.slice(0, end)
      const groups = group === '' ? [whole] : whole.split(group)
      const integer = groups.join('')
      // Zeros fill a number up only as far as the options say.
      const overfilled = integer.startsWith('0') && integer.length > this.#minimumInteger
      if (groups.length > 1 && (overfilled || !groups.every(standsAsGroup))) readable = false
      return `${integer}${end < 0 ? '' : `.${number.slice(end + 1)}`}`
    })
    return readable ? plain : null
  }

  #createReader(): Reader {
    const decimal = this.#fold(this.#decimal), group = this.#group
    // A point also starts the fraction, wherever the locale does not group with it.
    const separators = (decimal === '.' || group === '.' ? [decimal] : [decimal, '.']).map(escape).join('')
    const affixes = new Map<string, Affix>()
    const add = (affix: Affix): void => {
      const key = `${affix.prefix}\n${affix.suffix}`
      if (key !== '\n' && !affixes.has(key)) affixes.set(key, affix)
    }
    // Of two equal texts the first counts, which is the positive one.
    for (const negative of [false, true]) for (const formatter of [this.#shown, this.#sample]) for (const sample of samples) {
      const parts = formatter.formatToParts(negative ? -sample : sample), numeric = parts.map(({ type }) => type === 'integer' || type === 'fraction')
      const join = (around: readonly Intl.NumberFormatPart[]): string => this.#fold(around.map(({ value }) => value).join('')).trim()
      const prefix = join(parts.slice(0, numeric.indexOf(true))), suffix = join(parts.slice(numeric.lastIndexOf(true) + 1))
      add({ prefix, suffix, negative })
      // Some locales write the minus behind the currency, which a person may still type before it.
      if (!negative && prefix !== '' && !/[-+]/u.test(prefix)) add({ prefix: `-${prefix}`, suffix, negative: true })
    }
    const number = `\\d+${group === '' ? '' : `(?:${escape(group)}\\d+)*`}(?:[${separators}]\\d*)?|[${separators}]\\d+`
    return {
      affixes: [...affixes.values()].sort((left, right) => size(right) - size(left)),
      numbers: new RegExp(number, 'gu'),
      number: new RegExp(`^(?:${number})$`, 'u'),
      decimals: new RegExp(`[${separators}]`, 'u'),
    }
  }

  /** The text with the digits, spaces, signs and quotes of ASCII, whichever form of them a keyboard or a locale writes. */
  #fold(text: string): string {
    const digits = this.#digits, plain = text
      .replace(/[\u061c\u200e\u200f\u202a-\u202e\u2066-\u2069]/gu, '')
      .replace(/[\uff01-\uff5e]/gu, (character) => String.fromCharCode(character.charCodeAt(0) - 0xfee0))
      .replace(/\s/gu, ' ').replace(/\u2212/gu, '-').replace(/\u2019/gu, '\'').replace(/\uffe5/gu, '¥').replace(/\uffe6/gu, '₩').replace(/\u066a/gu, '%')
      .replace(/[\u0660-\u0669\u06f0-\u06f9]/gu, (digit) => String(digitValue(digit.charCodeAt(0))))
    return digits === null ? plain : Array.from(plain, (character) => {
      const digit = digits.indexOf(character)
      return digit < 0 ? character : String(digit)
    }).join('')
  }
}

/** Whether as many digits can stand between group separators, as in `1,234,567` and `12,34,567`. */
function standsAsGroup({ length }: string, index: number, groups: readonly string[]): boolean {
  return index === 0 ? length <= 3 : length === 3 || (length === 2 && index < groups.length - 1)
}

function size({ prefix, suffix }: Affix): number {
  return prefix.length + suffix.length
}

function escape(character: string): string {
  return character.replace(/[\\^$.*+?()[\]{}|/]/gu, '\\$&')
}

let decimalText: boolean | undefined
/** Whether `Intl.NumberFormat.format` takes a decimal text as it is written, which older engines do not. */
function readsDecimalText(): boolean {
  return decimalText ??= new Intl.NumberFormat('en-US', { useGrouping: false }).format('9007199254740993' as unknown as number) === '9007199254740993'
}
