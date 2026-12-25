import { tryCreateTextEditingState, type TextEditingState } from '@sectile/core/text'
import { createTextState, remapTextState } from '@sectile/dom/text'

/** The state for the text its owner holds. A caret in use keeps its place in `current`; an idle field starts at the end. */
export function ownerTextState(
  text: string, current: TextEditingState | undefined, element: HTMLInputElement | HTMLTextAreaElement | null | undefined,
): TextEditingState {
  if (current?.snapshot.text === text) return current
  if (current === undefined || element?.matches(':focus') !== true) return createTextState(text)
  return remapTextState(element.value === current.snapshot.text ? captureNativeTextState(element, element.value) : current, text)
}

/** The text an element holds now, or `stateText` while it shows `shown` instead of the text of its state. */
export function heldText(element: HTMLInputElement | HTMLTextAreaElement, stateText: string, shown?: string): string {
  return element.value === shown ? stateText : element.value
}

/** The state of the text an element holds now, with its selection. `stateText` stands for a text that no state can hold. */
export function captureNativeTextState(
  element: HTMLInputElement | HTMLTextAreaElement,
  stateText: string,
  shown?: string,
): TextEditingState {
  const text = heldText(element, stateText, shown)
  if (text !== element.value) return createTextState(text)
  const start = element.selectionStart
  const end = element.selectionEnd
  const selection = start === null || end === null
    ? { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length }
    : element.selectionDirection === 'backward'
      ? { anchorCodeUnitOffset: end, focusCodeUnitOffset: start }
      : { anchorCodeUnitOffset: start, focusCodeUnitOffset: end }
  const state = tryCreateTextEditingState(text, selection)
  if (state.ok) return state.value
  const fallback = tryCreateTextEditingState(stateText, {
    anchorCodeUnitOffset: stateText.length,
    focusCodeUnitOffset: stateText.length,
  })
  if (!fallback.ok) throw new TypeError('Native text fallback state is invalid.')
  return fallback.value
}
