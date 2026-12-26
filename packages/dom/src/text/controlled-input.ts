import {
  applyTextEvent,
  remapTextSelection,
  remapTextState,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
  type TextSelectionInput,
} from '@sectile/core/text'
import { unwrap } from '@sectile/core/result'
import type { TextElement } from './text.contracts.js'

/**
 * A text as its element holds it: a textarea ends its lines with a line feed, an input has one line, and an address has
 * no space around it.
 */
export function toHeldText(text: string, element?: TextElement | null): string {
  if (element?.localName === 'textarea') return text.replace(/\r\n?/gu, '\n')
  if (element?.localName !== 'input') return text
  const line = text.replace(/[\r\n]/gu, ''), { type, multiple } = element as HTMLInputElement
  if (type === 'email' && multiple) return line.split(',').map(trimASCIIWhitespace).join(',')
  return type === 'url' || type === 'email' ? trimASCIIWhitespace(line) : line
}

/** The white space that an address loses in its element, which is less than `trim` takes. */
function trimASCIIWhitespace(text: string): string {
  const isSpace = (place: number): boolean => ' \t\f'.includes(text.charAt(place))
  let start = 0, end = text.length
  while (start < end && isSpace(start)) start += 1
  while (end > start && isSpace(end - 1)) end -= 1
  return text.slice(start, end)
}

/** A transferred field owns its recorded text, not the former native IME session. */
export function detachedFieldState<State extends { readonly inputState: TextEditingState }>(state: State): State {
  if (state.inputState.composition === null) return state
  const inputState = unwrap(applyTextEvent(state.inputState, { type: 'composition-commit' })).state
  return Object.freeze({ ...state, inputState })
}

interface SelectionElement {
  readonly selectionStart: number | null
  readonly selectionEnd: number | null
  readonly selectionDirection: 'forward' | 'backward' | 'none' | null
}

export function nativeFieldSelectionEvent(element: SelectionElement): TextEvent {
  const start = element.selectionStart ?? 0
  const end = element.selectionEnd ?? start
  const backward = element.selectionDirection === 'backward'
  const focus = backward ? end : start
  return {
    type: 'replace', startCodeUnitOffset: focus, endCodeUnitOffset: focus, text: '',
    selection: { anchorCodeUnitOffset: focus, focusCodeUnitOffset: backward ? start : end },
  }
}

/** Where the caret of an element is. Null for one that has none to tell, such as an email field. */
export function readNativeSelection(
  { selectionStart: start, selectionEnd: end, selectionDirection }: SelectionElement,
): TextSelectionInput | null {
  if (start === null || end === null) return null
  return selectionDirection === 'backward'
    ? { anchorCodeUnitOffset: end, focusCodeUnitOffset: start }
    : { anchorCodeUnitOffset: start, focusCodeUnitOffset: end }
}

/** The state with the selection its element has now, as long as the element shows the text of the state. */
export function withNativeSelection(
  inputState: TextEditingState,
  element: SelectionElement & Pick<TextElement, 'value'>,
): TextEditingState {
  const { text } = inputState.snapshot, selection = readNativeSelection(element)
  if (inputState.composition !== null || selection === null || element.value !== text) return inputState
  const result = tryCreateTextEditingState(text, selection)
  return result.ok ? result.value : inputState
}

/** Writes an owner's text into a field without a text state of its own; a caret in use keeps its place. */
export function writeFieldText(element: HTMLInputElement, given: string): void {
  const previous = element.value, text = toHeldText(given, element)
  if (previous === text) return
  const { selectionStart, selectionEnd, selectionDirection } = element
  element.value = text
  if (selectionStart === null || selectionEnd === null || element.matches?.(':focus') !== true) return
  const { anchorCodeUnitOffset: start, focusCodeUnitOffset: end } = remapTextSelection(
    { anchorCodeUnitOffset: selectionStart, focusCodeUnitOffset: selectionEnd }, previous, text,
  )
  element.setSelectionRange(start, end, selectionDirection ?? 'none')
}

/**
 * Settles the text of a field on the value its owner holds. A text that is still being typed is a draft and stays. A
 * text the field has proposed as a value is none: the next value from the owner replaces it, also when the owner kept
 * the value it had.
 */
export class FieldTextSettlement {
  readonly #element: TextElement
  #proposed: string | null = null

  constructor(element: TextElement) { this.#element = element }

  /** Call before the owner hears of the value that `text` stands for; null withdraws the proposal. */
  propose(text: string | null): void { this.#proposed = text }

  /** `previous` is the text of the value the field held, `next` that of the value its owner holds now. */
  settle(inputState: TextEditingState, previous: string, next: string): TextEditingState {
    const proposed = this.#proposed, { text } = inputState.snapshot
    this.#proposed = null
    const current = withNativeSelection(inputState, this.#element)
    return current.composition !== null || text !== previous && text !== proposed ? current : remapTextState(current, next)
  }
}
