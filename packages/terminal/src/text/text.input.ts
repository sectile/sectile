import type { TextEditingState, TextEvent, TextSelectionInput } from '@sectile/core/text'
import type { TerminalKeyboardInput } from '../keyboard.js'
import { nextGraphemeOffset, previousGraphemeOffset } from './grapheme.js'

/** What a key does to a text: it moves the caret, deletes, or writes in the place of what is selected. */
export function toTextEvent(input: TerminalKeyboardInput, state: TextEditingState): TextEvent | null {
  if (input.ctrlKey === true || input.altKey === true) return null
  const moved = toCaretEvent(state, input)
  if (moved !== null) return moved
  const { selection, text } = state.snapshot
  let { startCodeUnitOffset: start, endCodeUnitOffset: end } = selection, written = ''
  if (input.key === 'backspace') {
    if (start === end) start = previousGraphemeOffset(text, start)
  } else if (input.key === 'delete') {
    if (start === end) end = nextGraphemeOffset(text, end)
  } else {
    if (input.text === undefined || input.text.length === 0) return null
    written = input.text
  }
  return Object.freeze({
    type: 'replace', startCodeUnitOffset: start, endCodeUnitOffset: end, text: written,
    selection: collapsedSelection(start + written.length),
  })
}

/** What a key does to the caret of a text. With Shift it moves one end of the selection. */
function toCaretEvent({ snapshot: { selection, text } }: TextEditingState, { key, shiftKey }: TerminalKeyboardInput): TextEvent | null {
  const { startCodeUnitOffset: start, endCodeUnitOffset: end, focusCodeUnitOffset: caret } = selection
  const leaves = start !== end && shiftKey !== true
  let focus: number
  switch (key) {
    case 'home': focus = 0; break
    case 'end': focus = text.length; break
    case 'left': focus = leaves ? start : previousGraphemeOffset(text, caret); break
    case 'right': focus = leaves ? end : nextGraphemeOffset(text, caret); break
    default: return null
  }
  return Object.freeze({
    type: 'select',
    selection: shiftKey === true
      ? Object.freeze({ anchorCodeUnitOffset: selection.anchorCodeUnitOffset, focusCodeUnitOffset: focus })
      : collapsedSelection(focus),
  })
}

function collapsedSelection(offset: number): TextSelectionInput {
  return Object.freeze({ anchorCodeUnitOffset: offset, focusCodeUnitOffset: offset })
}
