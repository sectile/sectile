import type { NumberFieldFormat } from '@sectile/core/number-field'
import type { ConnectionListeners } from '../internal/connection-listeners.js'
import { SubmittedText } from './submitted-text.js'

export interface FormattedTextOptions {
  readonly element: HTMLInputElement
  readonly format: NumberFieldFormat
  readonly editable: () => boolean
  /** The text of the state, and that of the value the field holds. They differ while the text is a draft. */
  readonly getText: () => string
  readonly getCommittedText: () => string
  /** Writes `shown`, or the text of the state without one, into the element. */
  readonly render: () => void
}

interface Selection {
  readonly start: number
  readonly end: number
  readonly direction: 'forward' | 'backward' | 'none' | null
}

/** Where the caret was when the field was left, for a window or a script that comes back to it. */
interface LeftSelection extends Selection {
  readonly text: string
  /** The caret in the text that showed since then. Another one means that the browser placed it. */
  readonly idle: number | null
}

/**
 * The texts of a number field with a format: a settled number shows in the format until someone edits it, and its form
 * always submits plain decimal text.
 *
 * Focus shows the text to edit. A press waits for its end, because the browser places the caret by the text that is
 * under the pointer; the caret then goes beside the same digit.
 */
export class FormattedText {
  readonly #options: FormattedTextOptions
  readonly #submission: SubmittedText
  #editing: boolean
  #press: Document | null = null
  #left: LeftSelection | null = null

  public constructor(options: FormattedTextOptions, listeners: ConnectionListeners) {
    const { element } = options
    this.#options = options
    this.#submission = new SubmittedText(element, () => this.plain)
    this.#editing = options.editable() && element.matches?.(':focus') === true
    listeners.add(element, 'mousedown', (event) => { this.#startPress(event) })
    listeners.add(element, 'focus', () => { if (this.#press === null) this.#edit(this.#left) })
    listeners.add(element, 'keydown', () => { this.#edit(null) })
  }

  /** The text to show instead of that of the state, or null while someone edits it. */
  public get shown(): string | null {
    if (this.#editing) return null
    const { format, getText, getCommittedText } = this.#options, text = getText()
    if (text === '' || text !== getCommittedText()) return null
    const value = format.read(text)
    return value === null ? null : format.format(value)
  }

  /** What the field submits: the text a field without a format would hold. */
  public get plain(): string {
    const { format, getText } = this.#options, text = getText()
    return format.read(text) ?? text
  }

  public refresh(): void { this.#submission.connect() }

  /** The field lost its focus and settled its text. */
  public leave(): void {
    this.#endPress()
    if (!this.#editing) return
    const { element, render } = this.#options, text = element.value, selection = selectionOf(element)
    this.#editing = false
    render()
    this.#left = selection === null ? null : { ...selection, text, idle: element.selectionStart }
  }

  public disconnect(): void {
    this.#endPress()
    this.#submission.disconnect()
  }

  #edit(left: LeftSelection | null): void {
    this.#endPress()
    const { element, editable, render } = this.#options
    if (this.#editing || !editable()) return
    const shown = element.value, selection = selectionOf(element)
    this.#editing = true
    render()
    const text = element.value
    if (text === shown || selection === null) return
    const untouched = left?.text === text && selection.start === left.idle && selection.end === left.idle
    const { start, end, direction } = untouched ? left
      : { start: alignedOffset(shown, text, selection.start), end: alignedOffset(shown, text, selection.end), direction: selection.direction }
    element.setSelectionRange(start, end, direction ?? 'none')
  }

  #startPress(event: MouseEvent): void {
    // Another button opens a menu, which can take the end of the press and then pastes into the text.
    if (this.#editing || event.button !== 0 || !this.#options.editable()) return
    this.#endPress()
    this.#press = this.#options.element.ownerDocument
    this.#press.addEventListener('mouseup', this.#finishPress, true)
  }

  readonly #finishPress = (): void => {
    this.#endPress()
    // An application can keep a press from moving the focus.
    if (this.#options.element.matches(':focus')) this.#edit(null)
  }

  #endPress(): void {
    this.#press?.removeEventListener('mouseup', this.#finishPress, true)
    this.#press = null
  }
}

function selectionOf({ selectionStart: start, selectionEnd: end, selectionDirection: direction }: HTMLInputElement): Selection | null {
  return start === null || end === null ? null : { start, end, direction }
}

/** Where an offset of the shown text belongs in the text to edit: after the same digits. */
export function alignedOffset(shown: string, text: string, offset: number): number {
  if (offset === 0) return 0
  let aligned = 0, reached: number | undefined
  for (let index = 0; index < shown.length; index += 1) {
    if (index === offset) reached = aligned
    if (shown[index] === text[aligned]) aligned += 1
    // A format can write the sign in another way, as in (1,234).
    else if (aligned === 0 && text[0] === '-' && shown[index] === text[1]) aligned = 2
  }
  // After the last digit it is at the end, also behind a currency.
  if (reached === undefined || reached === aligned) return text.length
  return reached === 0 && text[0] === '-' ? 1 : reached
}
