import { unwrap } from '../../result.js'
import type { Result } from '../../shared.js'
import { tryCreateBoundedRange, type BoundedRangeInput, type QuantizedRange } from '../../structures/range.js'
import { fail, ok } from '../kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from '../kernel/machine.js'

export type SliderStep = 'increment' | 'decrement' | 'page-up' | 'page-down' | 'home' | 'end'

export type SliderEvent = SliderStep | { readonly type: 'set-tick'; readonly tick: number }

/** The value is a decimal text, which means the same when another range takes the place of this one. A tick would not. */
export interface SliderState {
  readonly value: string
}

/** A slider asks its host for nothing. What it shows follows from the state. */
export type SliderUpdate = MachineUpdate<SliderState, never>

/** How many steps a page has where nobody says so. */
export const DEFAULT_RANGE_PAGE = 10

export function createSliderState(range: QuantizedRange, value: string = range.lower): SliderState {
  return unwrap(tryCreateSliderState(range, value))
}

export function tryCreateSliderState(range: QuantizedRange, value: string = range.lower): Result<SliderState> {
  const tick = range.tickOf(value)
  return tick === null
    ? fail('construction', 'slider-value-off-range', 'Slider value must be a value of the range.', describe(range, value))
    : ok(stateAt(range, tick))
}

export function applySliderEvent(
  range: QuantizedRange,
  state: SliderState,
  event: SliderEvent,
  page: number = DEFAULT_RANGE_PAGE,
): Result<SliderUpdate> {
  const tick = range.tickOf(state.value)
  if (tick === null) {
    return fail('transition-rejection', 'slider-value-off-range', 'Slider value must be a value of the range.', describe(range, state.value))
  }
  const direct = isTickEvent(event)
  if (!direct && !isSliderStep(event)) {
    return fail('transition-rejection', 'invalid-slider-event', 'Slider event must name a step or a tick.', { event })
  }
  if (!isPage(page)) {
    return fail('transition-rejection', 'invalid-slider-page', 'Slider page must be a positive safe integer.', { page })
  }
  if (direct && !isTick(range, event.tick)) {
    return fail('transition-rejection', 'slider-tick-outside-range', 'A slider goes only to a tick of its range.', {
      tick: event.tick, count: range.count,
    })
  }
  const next = direct ? event.tick : moveTick(range, tick, event, page)
  return createMachineUpdate(next === tick ? state : stateAt(range, next))
}

/**
 * Takes the value of the owner, which may lie beside the range or come from another one. The nearest value of the range
 * takes its place, and the upper one of two that are equally near.
 */
export function synchronizeSliderState(
  range: QuantizedRange,
  state: SliderState,
  value: string = state.value,
): Result<SliderState> {
  const tick = range.nearestTick(value, 'upper')
  if (tick === null) return fail('construction', 'invalid-decimal', 'Slider value must be a decimal text.', { value })
  const next = stateAt(range, tick)
  return ok(next.value === state.value ? state : next)
}

/** Where a step leads. It stops at the bounds. */
export function moveTick({ count }: QuantizedRange, tick: number, step: SliderStep, page: number = DEFAULT_RANGE_PAGE): number {
  switch (step) {
    case 'increment': return tick === count ? count : tick + 1
    case 'decrement': return tick === 0 ? 0 : tick - 1
    case 'page-up': return page >= count - tick ? count : tick + page
    case 'page-down': return page >= tick ? 0 : tick - page
    case 'home': return 0
    case 'end': return count
  }
}

export function isTick({ count }: QuantizedRange, tick: unknown): boolean {
  return Number.isSafeInteger(tick) && (tick as number) >= 0 && (tick as number) <= count
}

export function isPage(page: unknown): boolean {
  return Number.isSafeInteger(page) && (page as number) >= 1
}

export function isSliderStep(event: unknown): event is SliderStep {
  return event === 'increment' || event === 'decrement' || event === 'page-up' || event === 'page-down'
    || event === 'home' || event === 'end'
}

export function isTickEvent(event: unknown): event is Exclude<SliderEvent, SliderStep> {
  return typeof event === 'object' && event !== null && 'type' in event && event.type === 'set-tick' && 'tick' in event
}

function stateAt(range: QuantizedRange, tick: number): SliderState {
  return Object.freeze({ value: range.valueAt(tick) as string })
}

function describe({ lower, upper, step }: QuantizedRange, value: unknown) {
  return { value, lower, upper, step }
}

export interface RangeSetup { readonly range: QuantizedRange; readonly page: number }

/** The range and the page of a configuration. */
export function tryRangeSetup(configuration: BoundedRangeInput & { readonly page?: number }): Result<RangeSetup> {
  const range = tryCreateBoundedRange(configuration), { page = DEFAULT_RANGE_PAGE } = configuration
  if (!range.ok) return range
  return isPage(page)
    ? ok({ range: range.value, page })
    : fail('construction', 'invalid-slider-page', 'A page must be a positive safe integer.', { page })
}
