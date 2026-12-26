import { normalizeTelText, type TelFieldPolicies } from '@sectile/core/tel-text'
import { formEventRoot } from './internal/form-events.js'
import { connectTextValidity, type TextFieldIssue, type TextIssueDetails, type TextValidityConnection } from './text/validity.js'
import { cancelDraftOnEscape } from './text/draft-settlement.js'
import { bindDraftSubmission, type DraftPreparation, type DraftSettlement } from './text/draft-submission.js'

export type { TelFieldPolicies } from '@sectile/core/tel-text'
// The Korean preset is owned by Core; it is offered here so a field and its preset share one subpath.
export { koreaTelPolicies } from '@sectile/core/tel-format'

export interface TelFieldOptions {
  readonly element: HTMLInputElement
  /** The settled draft of the text owner; null while it is composing or unsettled. */
  readonly getText: () => string | null
  /** Replace the displayed text through the text owner. */
  readonly setText: (text: string) => void
  readonly policies?: TelFieldPolicies
  /** Controlled canonical value. */
  readonly value?: string | null
  readonly defaultValue?: string | null
  readonly message?: (issue: TextFieldIssue, details: TextIssueDetails) => string
  readonly onValueChange: (value: string | null) => void
  readonly onIssueChange?: (issue: TextFieldIssue | null) => void
  /**
   * Called after a native reset of the input's form was applied, for a field that no Form registered. The owner
   * restores its default value and discards the draft; a form's own reset path may call the same restore.
   */
  readonly onFormReset?: () => void
}

export type TelFieldValueChangeHandler = TelFieldOptions['onValueChange']

/** Options a connection accepts after it was created. A key that is present replaces the option; an absent key keeps it. */
export interface TelFieldConfiguration {
  readonly policies?: TelFieldPolicies | undefined
  readonly message?: TelFieldOptions['message'] | undefined
}

export interface TelFieldControlledValues {
  readonly value: string | null
  /** Replace the text even when the value is unchanged, as a form reset does with a kept invalid draft. */
  readonly discardDraft?: boolean
}

export interface TelFieldConnection {
  getValue(): string | null
  getIssue(): TextFieldIssue | null
  /**
   * Settle the draft: a number commits and shows its formatted text, an empty draft commits null, and a draft that
   * is not a number is kept, commits null and reports `invalid-format`. False while the field is composing or
   * when the draft is invalid.
   */
  commit(): boolean
  /** Restore the text of the committed value. */
  cancel(): void
  /** Take a value from the owner: a controlled update or a form reset. A value already proposed is not rewritten. */
  syncControlledValues(values: TelFieldControlledValues): void
  /**
   * Settle a pending draft before the form reads its values, as a programmatic submission does while the field is
   * still being edited. False while the field is composing and when the draft is not a number. It waits while the owner
   * of a controlled value answers, and tells an owner that kept its value as `'unavailable'`.
   */
  prepareSubmission(): DraftPreparation
  /** Read the validity attributes again after `required` changed. */
  refresh(): void
  /**
   * Replace the policies or the message function without a new connection. The kept draft, the committed value and
   * the issue stay as they are; the standing issue is localized again. The displayed text is not formatted again.
   */
  configure(configuration: TelFieldConfiguration): void
  disconnect(): void
}

export function connectTelField(options: TelFieldOptions): TelFieldConnection {
  return new DOMTelField(options)
}

const parseTelText = (text: string): string | null => {
  const result = normalizeTelText(text)
  return result.ok ? result.value : null
}

class DOMTelField implements TelFieldConnection, EventListenerObject {
  readonly #options: TelFieldOptions
  readonly #validity: TextValidityConnection
  readonly #formEvents: Node
  #policies: TelFieldPolicies | undefined
  #value: string | null
  #resetTimer: ReturnType<typeof setTimeout> | null = null
  #connected = true
  #refused = false
  readonly #submission = bindDraftSubmission({
    inputs: () => [this.#options.element], settle: () => this.#settle(), committedText: () => this.#display(this.#value),
  })

  public constructor(options: TelFieldOptions) {
    this.#options = options
    this.#policies = options.policies
    this.#value = options.value !== undefined ? options.value : options.defaultValue ?? null
    this.#validity = connectTextValidity({
      element: options.element,
      ...(options.message === undefined ? {} : { message: options.message }),
      ...(options.onIssueChange === undefined ? {} : { onIssueChange: options.onIssueChange }),
    })
    options.element.addEventListener('input', this)
    options.element.addEventListener('keydown', this)
    options.element.addEventListener('change', this)
    options.element.addEventListener('blur', this)
    this.#formEvents = formEventRoot(options.element)
    if (options.onFormReset !== undefined) this.#formEvents.addEventListener('reset', this, true)
    this.#submission(options.element.form)
  }

  public getValue(): string | null {
    return this.#value
  }

  public getIssue(): TextFieldIssue | null {
    return this.#validity.getIssue()
  }

  public commit(): boolean {
    const text = this.#options.getText()
    if (text === null || !this.#connected) return false
    if (text.trim().length === 0) {
      this.#validity.refresh(null)
      this.#propose(null)
      if (text.length > 0) this.#options.setText('')
      return true
    }
    const value = (this.#policies?.parse ?? parseTelText)(text)
    if (value === null) {
      this.#propose(null)
      this.#validity.refresh('invalid-format')
      this.#refused = true
      return false
    }
    this.#validity.refresh(null)
    this.#propose(value)
    const display = this.#display(value)
    if (display !== text) this.#options.setText(display)
    return true
  }

  public cancel(): void {
    if (!this.#connected) return
    this.#validity.refresh(null)
    this.#options.setText(this.#display(this.#value))
  }

  public syncControlledValues(values: TelFieldControlledValues): void {
    if (!this.#connected || values.value === this.#value && values.discardDraft !== true) return
    this.#value = values.value
    this.#validity.refresh(null)
    this.#options.setText(this.#display(values.value))
  }

  public refresh(): void {
    if (!this.#connected) return
    this.#validity.refresh()
    this.#submission(this.#options.element.form)
  }

  public configure(configuration: TelFieldConfiguration): void {
    if (!this.#connected) return
    if ('policies' in configuration) this.#policies = configuration.policies
    if ('message' in configuration) this.#validity.configure({ message: configuration.message })
  }

  public prepareSubmission(): DraftPreparation {
    return this.#connected && this.#submission.prepare()
  }

  #settle(): DraftSettlement {
    const { element, getText, value: controlled } = this.#options
    // Its text stays as its owner wrote it.
    if (element.disabled || element.readOnly) return 'settled'
    const text = getText(), value = this.#value
    // A composing field has no settled draft to submit.
    if (text === null) return 'refused'
    if (text === this.#display(value)) return 'settled'
    if (!this.commit()) return 'refused'
    return controlled === undefined || this.#value === value ? 'settled' : 'unanswered'
  }

  public disconnect(): void {
    if (!this.#connected) return
    this.#connected = false
    this.#submission()
    this.#validity.disconnect()
    this.#options.element.removeEventListener('input', this)
    this.#options.element.removeEventListener('keydown', this)
    this.#options.element.removeEventListener('change', this)
    this.#options.element.removeEventListener('blur', this)
    this.#formEvents.removeEventListener('reset', this, true)
    if (this.#resetTimer !== null) clearTimeout(this.#resetTimer)
    this.#resetTimer = null
  }

  public handleEvent(event: Event): void {
    if (event.type === 'reset') {
      // The capture listener sees every form around it; only this input's form restores it. The native
      // reset applies after the event, so the owner is asked once that task is over.
      if (event.target === this.#options.element.form && this.#resetTimer === null) {
        this.#resetTimer = setTimeout(() => {
          this.#resetTimer = null
          if (this.#connected && !event.defaultPrevented) this.#options.onFormReset?.()
        }, 0)
      }
      return
    }
    if (event.type === 'input') {
      // The report is about the refused text, so it ends with the next edit, as the report of a date or a number does.
      if (this.#refused) this.#validity.refresh(null)
      this.#refused = false
      return
    }
    if (event.type !== 'keydown') {
      // Focus loss and autofill settle the draft; an invalid draft stays for the user to correct.
      this.commit()
      return
    }
    const key = event as KeyboardEvent
    if (key.defaultPrevented || key.isComposing) return
    // Enter keeps its native submission of an enclosing form.
    if (key.key === 'Enter') this.commit()
    else if (key.key === 'Escape') cancelDraftOnEscape(key, this.#hasDraft(), () => this.cancel())
  }

  #hasDraft(): boolean {
    const text = this.#options.getText()
    return text !== null && text !== this.#display(this.#value)
  }

  #display(value: string | null): string {
    return value === null ? '' : (this.#policies?.format ?? identity)(value)
  }

  #propose(value: string | null): void {
    if (value === this.#value) return
    this.#value = value
    this.#options.onValueChange(value)
  }
}

function identity(value: string): string {
  return value
}
