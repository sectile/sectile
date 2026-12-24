import type { TextFieldIssue, TextIssueDetails } from '../text/validity.js'
import { defaultSchemes, nativeTextIssue, textIssueDetails } from '../text/native-issue.js'

/** What a form control reports about its value: a text issue, or a value beyond the bounds of the control. */
export type FormControlIssue = TextFieldIssue | 'out-of-range'

export interface FormControlIssueDetails extends TextIssueDetails {
  /** The bounds as the control states them. */
  readonly min?: string
  readonly max?: string
}

/** The localized text of an issue. An empty text leaves the issue to the next text, last the message of the browser. */
export type FormControlMessages = (issue: FormControlIssue, details: FormControlIssueDetails) => string

type ValidatedElement = HTMLInputElement

/**
 * The provided text for the native constraint an element fails, or an empty text when there is none. A custom error is
 * the text of the application, so it is left to the element.
 */
export function nativeIssueMessage(element: Element, messages: FormControlMessages | undefined): string {
  const validity = (element as Partial<ValidatedElement>).validity
  const issue = messages === undefined || validity === undefined || validity.customError ? null : nativeIssue(validity)
  return issue === null ? '' : messages!(issue, issueDetails(element as ValidatedElement, issue)).trim()
}

// An input that cannot read its text also reports a missing value, so the unreadable text is named first.
function nativeIssue(validity: ValidityState): FormControlIssue | null {
  return validity.badInput ? 'invalid-format'
    : nativeTextIssue(validity) ?? (validity.rangeUnderflow || validity.rangeOverflow ? 'out-of-range' : null)
}

function issueDetails(element: ValidatedElement, issue: FormControlIssue): FormControlIssueDetails {
  // A native `url` input accepts every scheme; the usual ones let a message give an example.
  const details = textIssueDetails(element, issue === 'type-mismatch' && element.type === 'url' ? defaultSchemes : undefined)
  if (issue !== 'out-of-range') return details
  const { min, max } = element
  return Object.freeze({ ...details, ...(min ? { min } : {}), ...(max ? { max } : {}) })
}

export interface NativeMessagesOptions {
  /** The document or shadow root the control lives in. */
  readonly root: Node
  /** Whether an element is an input of the control. */
  readonly owns: (element: Element) => boolean
  readonly messages: FormControlMessages
}

export interface NativeMessagesConnection {
  /** Withdraw a text whose constraint the value satisfies by now. */
  refresh(): void
  disconnect(): void
}

const releaseEvents = ['pointerdown', 'keydown', 'input', 'change', 'reset'] as const

/**
 * Show the provided text in the bubble the browser opens for a control no form registered. The element carries the
 * text from its `invalid` event until the next interaction, because a custom error keeps an element invalid after
 * its value is right.
 */
export function connectNativeMessages({ root, owns, messages }: NativeMessagesOptions): NativeMessagesConnection {
  const texts = new Map<ValidatedElement, string>()
  const { signal, abort } = abortable()
  let released: (() => void) | undefined
  const withdraw = (element: ValidatedElement): void => {
    // The application may have replaced the text with its own.
    if (element.validationMessage === texts.get(element)) element.setCustomValidity('')
    texts.delete(element)
    if (texts.size > 0) return
    released?.()
    released = undefined
  }
  const withdrawAll = (): void => texts.forEach((_text, element) => withdraw(element))
  const show = (event: Event): void => {
    const element = event.currentTarget as ValidatedElement
    withdraw(element)
    const text = event.defaultPrevented || signal.aborted ? '' : nativeIssueMessage(element, messages)
    if (text === '') return
    element.setCustomValidity(text)
    texts.set(element, text)
    if (released !== undefined) return
    const interaction = abortable()
    released = interaction.abort
    for (const type of releaseEvents) element.ownerDocument.addEventListener(type, withdrawAll, { capture: true, signal: interaction.signal })
  }
  root.addEventListener('invalid', ({ target }) => {
    // The listeners of the element run first: they may stop the bubble or set a text of their own.
    if (owns(target as Element)) target!.addEventListener('invalid', show, { once: true })
  }, { capture: true, signal })
  return {
    refresh: () => texts.forEach((_text, element) => { if (nativeIssue(element.validity) === null) withdraw(element) }),
    disconnect() { abort(); withdrawAll() },
  }
}

function abortable(): { readonly signal: AbortSignal; readonly abort: () => void } {
  const controller = new AbortController()
  return { signal: controller.signal, abort: () => controller.abort() }
}
