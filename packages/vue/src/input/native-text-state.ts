import { tryCreateTextEditingState, type TextEditingState } from '@sectile/core/text'

/** The state of the text an element holds now, with its selection. `stateText` stands for a text that no state can hold. */
export function captureNativeTextState(
  element: HTMLInputElement | HTMLTextAreaElement,
  stateText: string,
): TextEditingState {
  const text = element.value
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
