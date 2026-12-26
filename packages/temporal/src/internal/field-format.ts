/** How a field writes a value as a text, and where the parts of the value stand in it. */
import type { TemporalResult } from '../error.js'

export type FieldDigits = readonly [string, string, string, string, string, string, string, string, string, string]

export const LATIN_DIGITS: FieldDigits = /* @__PURE__ */ Object.freeze(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'] as const)

/** Shared glyph admission; field order, literals and value semantics stay with each field. */
export function validFieldDigits(value: unknown): value is FieldDigits {
  return Array.isArray(value) && value.length === 10 && new Set(value).size === 10
    && value.every(text => typeof text === 'string' && text.length >= 1 && text.length <= 2
      && [...text].length === 1 && text.length === value[0].length)
}

export interface FieldLayout<Part extends string> {
  readonly parts: readonly Part[]
  /** Where each part begins and ends, in code units. */
  readonly starts: readonly number[]
  readonly ends: readonly number[]
}

export interface FieldNotation<Value, Part extends string, Style> {
  /** What a state in this notation has beside its value and its text. A default is left out. */
  readonly style: Style
  /** The most code units that a text of the field may have. */
  readonly maximum: number
  /** The parts of a value. Its text may end before the last ones, which are zero then. */
  readonly layout: (value: Value) => FieldLayout<Part>
  /**
   * Writes a value. `part` is one that the text shows also while it is zero. Fails when the notation has no place for a
   * part of the value.
   */
  readonly write: (value: Value, part?: Part) => TemporalResult<string>
  /** Reads a text in this notation. */
  readonly read: (text: string) => TemporalResult<Value>
  /** Reads a text that a person wrote in another usual way. */
  readonly readLoosely: (text: string) => TemporalResult<Value>
  /** The digits that a part is written with. */
  readonly digits: (part: Part) => FieldDigits
  /** The value that a text names, for a notation without the smaller parts: the first day of a month. */
  readonly round?: (value: Value) => Value
}

/**
 * The text with the spaces that a keyboard has. Locale data uses others, before AM or around a date, that nobody can
 * type. Each of them is one code unit, so every place in the text stays where it is.
 */
export function plainSpaces(text: string): string {
  return text.replace(/\p{Zs}/gu, ' ')
}

/** The text without the marks that order it on the screen, which a keyboard has as little. */
export function withoutDirectionMarks(text: string): string {
  return text.replace(/[\u061c\u200e\u200f]/gu, '')
}

/**
 * What `read` makes of a text without direction marks and without spaces around it, then also with full-width characters
 * as plain ones. `input` is the last of these texts, for a reader that goes on from there.
 */
export function readPlainly<Value>(
  text: string, read: (text: string) => TemporalResult<Value>,
): { readonly input: string; readonly result: TemporalResult<Value> } {
  const plain = withoutDirectionMarks(text).trim(), result = read(plain), input = plain.normalize('NFKC')
  return { input, result: result.ok || input === plain ? result : read(input) }
}
