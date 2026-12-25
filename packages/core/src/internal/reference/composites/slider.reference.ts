import type { QuantizedRange } from '../../../structures/range.js'
import type { SliderEvent, SliderState } from '../../composites/slider.composite.js'

export type ReferenceSliderResult =
  | { readonly ok: true; readonly value: { readonly state: SliderState; readonly commands: readonly never[] } }
  | { readonly ok: false; readonly errorClass: 'transition-rejection'; readonly errorCode: string }

export function createReferenceSliderState(value: string): SliderState {
  return Object.freeze({ value })
}

/** Lists every value of the range and moves along the list, without a calculation of its own. */
export function applyReferenceSliderEvent(
  range: QuantizedRange,
  state: SliderState,
  event: SliderEvent,
  page = 10,
): ReferenceSliderResult {
  const values = listReferenceValues(range), from = values.indexOf(state.value)
  if (from === -1) return referenceRejected('slider-value-off-range')
  if (typeof event === 'object' && event !== null && event.type === 'set-tick') {
    if (!Number.isSafeInteger(page) || page < 1) return referenceRejected('invalid-slider-page')
    const value = values[event.tick]
    return value === undefined ? referenceRejected('slider-tick-outside-range') : referenceAccepted(value)
  }
  const path: Partial<Record<string, readonly string[]>> = {
    increment: values.slice(from, from + 2),
    decrement: values.slice(Math.max(0, from - 1), from + 1).reverse(),
    'page-up': values.slice(from, from + page + 1),
    'page-down': values.slice(Math.max(0, from - page), from + 1).reverse(),
    home: values.slice(0, 1),
    end: values.slice(-1),
  }
  const steps = typeof event === 'string' ? path[event] : undefined
  if (steps === undefined) return referenceRejected('invalid-slider-event')
  if (!Number.isSafeInteger(page) || page < 1) return referenceRejected('invalid-slider-page')
  return referenceAccepted(steps.at(-1) as string)
}

export function listReferenceValues(range: QuantizedRange): readonly string[] {
  return Array.from({ length: range.cardinality }, (_, tick) => range.valueAt(tick) as string)
}

function referenceAccepted(value: string): ReferenceSliderResult {
  return { ok: true, value: { state: createReferenceSliderState(value), commands: [] } }
}

function referenceRejected(errorCode: string): ReferenceSliderResult {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}
