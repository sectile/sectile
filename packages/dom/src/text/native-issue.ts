import type { TextFieldIssue, TextIssueDetails } from './validity.js'

export const defaultSchemes: readonly string[] = Object.freeze(['http', 'https'])

/** The first text constraint of the platform that a value fails, in the order the browsers report them. */
export function nativeTextIssue(validity: ValidityState): TextFieldIssue | null {
  if (validity.valueMissing) return 'missing'
  if (validity.typeMismatch) return 'type-mismatch'
  if (validity.tooShort) return 'too-short'
  if (validity.tooLong) return 'too-long'
  return validity.patternMismatch ? 'pattern-mismatch' : null
}

export function textIssueDetails(element: HTMLInputElement, schemes: readonly string[] | undefined): TextIssueDetails {
  const { minLength, maxLength, title } = element
  return Object.freeze({
    ...(minLength >= 0 ? { minLength } : {}),
    ...(maxLength >= 0 ? { maxLength } : {}),
    ...(title ? { title } : {}),
    ...(schemes === undefined ? {} : { schemes }),
  })
}
