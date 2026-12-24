import {
  applyTextEvent,
  createTextEditingState,
  isTextCodeUnitBoundary,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
} from '@sectile/core/text'
import { unwrap } from '@sectile/core/result'
import { deriveNativeReplacement } from './element-binding.js'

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

/** The state with the selection its element has now. */
function withNativeSelection(
  inputState: TextEditingState,
  element: SelectionElement,
): TextEditingState {
  if (inputState.composition !== null || element.selectionStart === null) return inputState
  const start = element.selectionStart
  const end = element.selectionEnd ?? start
  const backward = element.selectionDirection === 'backward'
  const result = tryCreateTextEditingState(inputState.snapshot.text, {
    anchorCodeUnitOffset: backward ? end : start,
    focusCodeUnitOffset: backward ? start : end,
  })
  return result.ok ? result.value : inputState
}

/** Where an offset of `previous` belongs in `next`: beside the same text, or at the end when it was there. */
function mapTextOffset(previous: string, next: string): (offset: number) => number {
  const { startCodeUnitOffset: start } = deriveNativeReplacement(previous, next)
  return (offset) => {
    if (offset === previous.length) return next.length
    if (offset <= start) return offset
    // An owner changes what was just typed, before the caret; the text after it was settled earlier and keeps its length.
    const mapped = Math.max(start, next.length - (previous.length - offset))
    return isTextCodeUnitBoundary(next, mapped) ? mapped : mapped - 1
  }
}

/** The state with the text its owner answered instead. The selection keeps its place beside the same text. */
export function remapTextState(state: TextEditingState, text: string): TextEditingState {
  const { selection, text: previous } = state.snapshot
  const map = mapTextOffset(previous, text)
  return createTextEditingState(text, {
    anchorCodeUnitOffset: map(selection.anchorCodeUnitOffset),
    focusCodeUnitOffset: map(selection.focusCodeUnitOffset),
  })
}

/** Writes an owner's text into a field without a text state of its own; a caret in use keeps its place. */
export function writeFieldText(element: HTMLInputElement, text: string): void {
  const previous = element.value
  if (previous === text) return
  const { selectionStart, selectionEnd, selectionDirection } = element
  element.value = text
  if (selectionStart === null || selectionEnd === null || element.matches?.(':focus') !== true) return
  const map = mapTextOffset(previous, text)
  element.setSelectionRange(map(selectionStart), map(selectionEnd), selectionDirection ?? 'none')
}

/**
 * Settles the text of a field on the value its owner holds. A text that is still being typed is a draft and stays. A
 * text the field has proposed as a value is none: the next value from the owner replaces it, also when the owner kept
 * the value it had.
 */
export class FieldTextSettlement {
  readonly #element: SelectionElement
  #proposed: string | null = null

  constructor(element: SelectionElement) { this.#element = element }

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
