import type { TextFieldIssue, TextIssueDetails } from './validity.js'

/**
 * What a form control reports about its value: a text issue, a value beyond its bounds or between its steps, a value it
 * does not offer, a range that ends before it starts, or an entry that is not finished.
 */
export type FormControlIssue = TextFieldIssue | 'out-of-range' | 'step-mismatch' | 'unavailable' | 'reversed' | 'incomplete'

export interface FormControlIssueDetails extends TextIssueDetails {
  /** The bounds as the control states them. */
  readonly min?: string
  readonly max?: string
  /** The distance between two values the control takes. */
  readonly step?: string
  /** The pattern of a typed text, as the placeholder of the control shows it. */
  readonly format?: string
}

/** The localized text of an issue. An empty text leaves the issue to the next text, last the message of the browser. */
export type FormControlMessages = (issue: FormControlIssue, details: FormControlIssueDetails) => string

export interface DraftMessageOptions {
  /** The localized text for a typed text the field cannot accept. Without it the text is in English. */
  readonly message?: FormControlMessages | undefined
}

type DraftResult = { readonly ok: true } | {
  readonly ok: false
  readonly error?: { readonly code?: string; readonly message?: string }
}

const accepted: DraftResult = Object.freeze({ ok: true })
const issues: readonly (readonly [RegExp, FormControlIssue])[] = [
  [/required|missing|empty-value$|draft-empty$/u, 'missing'],
  [/(?:minimum|maximum|outside-range)$/u, 'out-of-range'],
  [/off-step$/u, 'step-mismatch'],
  [/unavailable$/u, 'unavailable'],
  [/^inverted/u, 'reversed'],
]

/** The issue that the code of a refused value stands for. */
export function draftIssue(code: string): FormControlIssue {
  return issues.find(([pattern]) => pattern.test(code))?.[1] ?? 'invalid-format'
}

/** Reports at an input what became of the text typed into it. A message the application planted there stays. */
export class DraftValidity {
  readonly #input: HTMLInputElement
  readonly #options: DraftMessageOptions
  readonly #details: () => FormControlIssueDetails
  #refused = false

  public constructor(input: HTMLInputElement, options: DraftMessageOptions, details: () => FormControlIssueDetails) {
    this.#input = input; this.#options = options; this.#details = details
  }

  /** Whether a refused text is reported now. */
  public get isRefused(): boolean { return this.#refused }

  /** Reports a refused text, or withdraws the report for an accepted one. */
  public report(result: DraftResult = accepted): void {
    const code = result.ok ? '' : result.error?.code ?? ''
    // A disabled or read-only field refuses the event, which says nothing about its text.
    if (code.startsWith('interaction-')) return
    const input = this.#input as Pick<HTMLInputElement, 'setAttribute'> & Partial<Pick<HTMLInputElement, 'setCustomValidity' | 'validity'>>
    input.setAttribute('aria-invalid', String(!result.ok))
    if (this.#refused) input.setCustomValidity?.('')
    this.#refused = !result.ok
    if (result.ok) return
    const issue = draftIssue(code)
    // The browser reports an empty required input itself, and stops when a value arrives from elsewhere.
    if (issue === 'missing' && input.validity?.valueMissing) return
    input.setCustomValidity?.(this.#options.message?.(issue, this.#details()) || result.error?.message || 'The value is invalid.')
  }

  /** Withdraws the report once the field shows an accepted value, however that value arrived, or lets go of the input. */
  public settle(): void { if (this.#refused) this.report() }
}

/** The bounds of a field, in the text the field itself uses, and the pattern of that text. */
export function draftDetails<Value>(
  bounds: { readonly min?: Value; readonly max?: Value } | undefined,
  display: (value: Value) => string,
  format?: string,
): FormControlIssueDetails {
  return {
    ...(bounds?.min === undefined ? {} : { min: display(bounds.min) }),
    ...(bounds?.max === undefined ? {} : { max: display(bounds.max) }),
    ...(format ? { format } : {}),
  }
}
