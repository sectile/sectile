import type { ConnectionListeners } from '../internal/connection-listeners.js'

export interface FormattedTextOptions {
  readonly element: HTMLInputElement
  readonly editable: () => boolean
  /** The text of the state, and the one to show while nobody edits it. They are the same for a draft or without a format. */
  readonly getText: () => string
  readonly getRestingText: () => string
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
 * The texts of a number field with a format: a settled number shows in the format until someone edits it.
 *
 * Focus shows the text to edit. A press waits for its end, because the browser places the caret by the text that is
 * under the pointer; the caret then goes beside the same digit.
 */
export class FormattedText {
  readonly #options: FormattedTextOptions
  #editing: boolean
  #press: Document | null = null
  #left: LeftSelection | null = null

  public constructor(options: FormattedTextOptions, listeners: ConnectionListeners) {
    const { element } = options
    this.#options = options
    this.#editing = options.editable() && element.matches?.(':focus') === true
    listeners.add(element, 'mousedown', (event) => { this.#startPress(event) })
    listeners.add(element, 'focus', () => { if (this.#press === null) this.#edit(true) })
    listeners.add(element, 'keydown', () => { this.#edit(false) })
  }

  /** The text to show instead of that of the state, or null when that one shows. */
  public get shown(): string | null {
    const { editable, getText, getRestingText } = this.#options
    if (this.#editing && editable()) return null
    const shown = getRestingText()
    return shown === getText() ? null : shown
  }

  /** The field lost its focus and settled its text. */
  public leave(): void {
    this.#endPress()
    if (!this.#editing) return
    const { element, render } = this.#options, text = element.value, selection = selectionOf(element)
    this.#editing = false
    this.#left = null
    // Only another text moves the caret, which the browser otherwise keeps itself.
    if (this.shown === null) return
    render()
    if (selection !== null) this.#left = { ...selection, text, idle: element.selectionStart }
  }

  public disconnect(): void { this.#endPress() }

  /** `entered` says that the focus came just now, without a press. */
  #edit(entered: boolean): void {
    this.#endPress()
    const { element, editable, render } = this.#options
    if (this.#editing || !editable()) return
    const shown = this.shown, selection = selectionOf(element)
    this.#editing = true
    if (shown === null) return
    render()
    if (selection === null) return
    const { start, end, direction } = (entered ? this.#returned(selection, element.value) : null) ?? {
      start: alignedOffset(shown, element.value, selection.start), end: alignedOffset(shown, element.value, selection.end), direction: selection.direction,
    }
    element.setSelectionRange(start, end, direction ?? 'none')
  }

  /**
   * The caret of a field that the focus comes back to, or null for one that was placed in the meantime.
   *
   * Safari tells the start at the focus event whatever the caret is, and places it after the event. So the start says
   * nothing: the caret goes where it was, or to the end, where every browser has it in a text that was written.
   */
  #returned(selection: Selection, text: string): Selection | null {
    const left = this.#left?.text === text ? this.#left : null
    const isAt = (offset: number | null): boolean => selection.start === offset && selection.end === offset
    if (isAt(0)) return left ?? { start: text.length, end: text.length, direction: selection.direction }
    return left !== null && isAt(left.idle) ? left : null
  }

  #startPress(event: MouseEvent): void {
    // Another button opens a menu, which can take the end of the press and then pastes into the text.
    if (this.#editing || event.button !== 0 || !this.#options.editable() || this.shown === null) return
    this.#endPress()
    this.#press = this.#options.element.ownerDocument
    this.#press.addEventListener('mouseup', this.#finishPress, true)
  }

  readonly #finishPress = (): void => {
    this.#endPress()
    // An application can keep a press from moving the focus.
    if (this.#options.element.matches(':focus')) this.#edit(false)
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
