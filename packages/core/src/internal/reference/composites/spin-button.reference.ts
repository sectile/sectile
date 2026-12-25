import type { QuantizedRange } from '../../../structures/range.js'
import type { SpinButtonEvent, SpinButtonPolicies, SpinButtonState } from '../../../spin-button.js'
import { applyReferenceSliderEvent, createReferenceSliderState, listReferenceValues } from './slider.reference.js'

export type ReferenceSpinButtonResult =
  | { readonly ok: true; readonly value: { readonly state: SpinButtonState; readonly commands: readonly never[] } }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function createReferenceSpinButtonState(value = '0', draft: string | null = null): SpinButtonState {
  return Object.freeze({ value, draft })
}

/** Reads a typed text as a number. Good for the short texts of a test only. */
export function applyReferenceSpinButtonEvent(
  range: QuantizedRange,
  state: SpinButtonState,
  event: SpinButtonEvent,
  policies: SpinButtonPolicies = {},
): ReferenceSpinButtonResult {
  if (typeof event === 'object' && event !== null && event.type === 'input') return accepted(state.value, event.text)
  if (event === 'cancel') return accepted(state.value, null)
  if (event === 'commit') {
    if (state.draft === null) return accepted(state.value, null)
    const trimmed = state.draft.trim(), parsed = policies.parse === undefined ? trimmed : policies.parse(trimmed)
    const values = listReferenceValues(range), number = parsed === null || parsed.trim() === '' ? NaN : Number(parsed)
    const value = values.find((candidate) => Number(candidate) === number)
    if (value !== undefined) return accepted(value, null)
    if (trimmed === '') return rejected('spin-button-draft-empty')
    if (Number.isNaN(number)) return rejected('spin-button-draft-invalid')
    return rejected(number < Number(values[0]) || number > Number(values.at(-1))
      ? 'spin-button-draft-outside-range'
      : 'spin-button-draft-off-step')
  }
  // A step first commits the typed text, unless that text would be refused.
  const committed = applyReferenceSpinButtonEvent(range, state, 'commit', policies)
  const moved = applyReferenceSliderEvent(
    range, createReferenceSliderState(committed.ok ? committed.value.state.value : state.value), event, policies.page,
  )
  if (moved.ok) return accepted(moved.value.state.value, null)
  return rejected(moved.errorCode === 'invalid-slider-event' ? 'invalid-spin-button-event' : moved.errorCode)
}

function accepted(value: string, draft: string | null): ReferenceSpinButtonResult {
  return { ok: true, value: { state: createReferenceSpinButtonState(value, draft), commands: [] } }
}

function rejected(errorCode: string): ReferenceSpinButtonResult {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}
