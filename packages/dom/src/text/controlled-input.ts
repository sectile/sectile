import { remapTextSelection, tryCreateTextEditingState, type TextEditingState, type TextSelectionInput } from '@sectile/core/text'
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

interface SelectionElement {
  readonly selectionStart: number | null
  readonly selectionEnd: number | null
  readonly selectionDirection: 'forward' | 'backward' | 'none' | null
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
