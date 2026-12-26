/** The text of a field that stands for a value, and the draft of another value that a person types in its place. */
import type { InteractionIntent, Result } from '../../shared.js'
import { ok } from '../kernel/foundation.js'
import {
  remapTextSelection,
  tryCreateTextEditingState,
  type TextEditingState,
  type TextEvent,
  type TextSelectionInput,
} from './text.editing.js'

/**
 * What an event of a field with a typed value does. Moving the caret changes nothing, and a draft can always be given
 * up.
 */
export function valueFieldIntent(event: unknown): InteractionIntent {
  if (event === 'cancel') return 'configure'
  const { type, event: edit } = (event ?? {}) as { readonly type?: unknown; readonly event?: Partial<TextEvent> | null }
  return type === 'text' && edit?.type === 'select' ? 'navigate' : 'mutate'
}

/** The state of a text that nobody has edited yet, with the caret at its end. A state that shows the text stays. */
export function settleTextState(text: string, current?: TextEditingState): Result<TextEditingState> {
  return current?.composition === null && current.snapshot.text === text
    ? ok(current)
    : tryCreateTextEditingState(text, { anchorCodeUnitOffset: text.length, focusCodeUnitOffset: text.length })
}

/** The state with another text, which keeps the caret beside the same characters. `selection` is the one in use now. */
export function writeTextState(
  state: TextEditingState, text: string, selection: TextSelectionInput = state.snapshot.selection,
): Result<TextEditingState> {
  const { composition, snapshot: { text: previous, selection: held } } = state
  if (previous !== text) return tryCreateTextEditingState(text, remapTextSelection(selection, previous, text))
  return composition === null && held.anchorCodeUnitOffset === selection.anchorCodeUnitOffset
    && held.focusCodeUnitOffset === selection.focusCodeUnitOffset ? ok(state) : tryCreateTextEditingState(text, selection)
}

/**
 * Tells what a person is still typing from the text of a value. A field whose owner holds the value keeps the text it
 * has proposed until the owner answers, and that text is no draft although the held value has another one.
 */
export class TextDraftTracker {
  #proposed: string | null = null

  /** Hears of an accepted event: whether it leaves a draft, and the text that the field keeps. */
  accept(draft: boolean, text: string): void {
    // Moving the caret in a proposed text does not make a draft of it.
    if (!draft || text !== this.#proposed) this.#proposed = draft ? null : text
  }

  /** The owner has answered. */
  settle(): void { this.#proposed = null }

  /** `settled` is the text of the value that the field held until now. */
  isDraft({ composition, snapshot: { text } }: TextEditingState, settled: string): boolean {
    return composition !== null || text !== settled && text !== this.#proposed
  }
}
