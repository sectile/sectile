import type { InteractionStateInput } from './interaction.js'
import {
  applyTextEvent,
  createTextEditingState,
  normalizeTextEditingState,
  sameTextEditingState,
  type TextEditingState,
  type TextEvent,
} from './internal/editing/text.editing.js'
import { createMachineUpdate } from './internal/kernel/machine.js'
import { createConfiguredController, type ConfiguredController, type ControlHost } from './owned-controller.js'
import type { Result } from './shared.js'

export { settleTextState, TextDraftTracker, valueFieldIntent, writeTextState } from './internal/editing/draft.editing.js'
export {
  applyTextEvent,
  createTextEditingState,
  createTextSnapshot,
  findTextQuery,
  isTextCodeUnitBoundary,
  isWellFormedPlainText,
  normalizeTextEditingState,
  remapTextSelection,
  remapTextState,
  replacePlainText,
  sameTextEditingState,
  slicePlainText,
  tryCreateTextEditingState,
  tryCreateTextSnapshot,
  type TextComposition,
  type TextEditingState,
  type TextEvent,
  type TextReplacement,
  type TextSelection,
  type TextSelectionDirection,
  type TextSelectionInput,
  type TextSnapshot,
  type TextQuery,
  type TextQueryOptions,
  type TextUpdate,
} from './internal/editing/text.editing.js'

/** What the owner holds now. The value is given exactly when the control was created with it. */
export interface TextControlledValues { readonly value?: TextEditingState }

export interface TextValueChangeDetails {
  readonly value: TextEditingState
  /** What the owner was asked for last, or the value that it holds once it has answered. */
  readonly previousValue: TextEditingState
}

export interface TextControllerOptions extends InteractionStateInput, TextControlledValues {
  readonly defaultValue?: TextEditingState
  /** Hears of every other text, selection and composition. */
  readonly onValueChange?: (change: TextValueChangeDetails) => void
}

/** The text of a field without a screen. */
export type TextController<Input> = ConfiguredController<
  InteractionStateInput, TextEditingState, TextEvent, Input, never, TextControlledValues
>

/**
 * Creates the text of a field. An edit counts in the text that is accepted, and a field shows what a person wrote before
 * its owner has answered, so the owner also hears when the person goes back to the text that it holds.
 */
export function createTextController<Input>(
  options: TextControllerOptions,
  host: ControlHost<Input, TextEvent, never, never, TextEditingState>,
): Result<TextController<Input>> {
  const { value, defaultValue } = options, controlled = value !== undefined
  const created = createConfiguredController<
    InteractionStateInput, boolean, TextEditingState, TextEvent, never, Input, never, TextControlledValues
  >({
    name: 'text',
    prepare: ({ disabled, readOnly }) => ({ ok: true, value: disabled !== true && readOnly !== true }),
    create: (editable) => take(editable, value ?? defaultValue ?? createTextEditingState()),
    values: {
      value: {
        controlled,
        read: (state) => state,
        same: sameTextEditingState,
        notify: (next, previousValue) => { options.onValueChange?.(Object.freeze({ value: next, previousValue })) },
        writes: () => true,
        yields: true,
        follows: true,
      },
    },
    intent: (event) => event.type === 'select' ? 'navigate' : 'mutate',
    apply: (_editable, state, event) => applyTextEvent(state, event),
    reconcile: (_editable, previous, proposed) => ({ ok: true, value: controlled ? previous : proposed }),
    synchronize: (editable, state, { value: next = state }) => {
      const taken = take(editable, next)
      return taken.ok ? createMachineUpdate(taken.value) : taken
    },
  }, options, host)
  return created.ok ? { ok: true, value: created.value.controller } : created
}

/** What an input method composes stays in a field that can no longer be edited, as a text that is settled. */
function take(editable: boolean, given: TextEditingState): Result<TextEditingState> {
  const taken = normalizeTextEditingState(given)
  if (!taken.ok || editable || taken.value.composition === null) return taken
  const settled = applyTextEvent(taken.value, { type: 'composition-commit' })
  return settled.ok ? { ok: true, value: settled.value.state } : settled
}
