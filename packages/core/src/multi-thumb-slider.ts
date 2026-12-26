import type { InteractionIntent, InteractionStateInput } from './interaction.js'
import { isTick, moveTick } from './internal/composites/slider.composite.js'
import { sameDecimal } from './internal/kernel/bounded-scalar.js'
import { asTransitionRejection, fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { createCursorState, reconcileCursor, type CursorState } from './internal/state/cursor.state.js'
import {
  createConfiguredController,
  type ConfiguredController,
  type ConfiguredRuntime,
  type ControlHost,
} from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result, StableID } from './shared.js'
import { tryCreateBoundedRange, type BoundedRangeInput, type QuantizedRange } from './structures/range.js'
import { tryCreateSequence, type Sequence } from './structures/sequence.js'

export type { CursorState } from './internal/state/cursor.state.js'
export interface MultiThumbSliderState<ID extends StableID = StableID> {
  readonly cursor: CursorState<ID>
  /** The value of each thumb as decimal text, in the order of the thumbs. */
  readonly values: readonly string[]
}

export type MultiThumbSliderEvent<ID extends StableID = StableID> =
  | 'next-thumb'
  | 'previous-thumb'
  | 'increment'
  | 'decrement'
  | 'home'
  | 'end'
  | { readonly type: 'focus'; readonly id: ID }
  /** Moves a thumb to a tick of the range, or as far as its neighbors let it. */
  | { readonly type: 'set-tick'; readonly id: ID; readonly tick: number }

export interface MultiThumbSliderCommand<ID extends StableID = StableID> { readonly type: 'focus'; readonly id: ID }

export interface MultiThumbSliderPolicies {
  /** How many ticks two neighbors keep between them. Defaults to none, so two thumbs may meet. */
  readonly minGap?: number
  /** Lets a thumb pass the others, which then keep no gap either. */
  readonly allowCross?: boolean
}

export type MultiThumbSliderUpdate<ID extends StableID = StableID> = MachineUpdate<MultiThumbSliderState<ID>, MultiThumbSliderCommand<ID>>

export interface MultiThumbSliderThumbBounds {
  readonly index: number
  readonly tick: number
  readonly lowerTick: number
  readonly upperTick: number
}

/** How far a thumb can go now. Reads the values of the thumb and its two neighbors only. */
export function getMultiThumbSliderThumbBounds<ID extends StableID>(
  thumbs: Sequence<ID>,
  range: QuantizedRange,
  state: MultiThumbSliderState<NoInfer<ID>>,
  id: NoInfer<ID>,
  policies: MultiThumbSliderPolicies = {},
): Result<MultiThumbSliderThumbBounds> {
  const { values } = state, index = thumbs.indexOf(id), shape = checkShape(thumbs, values, policies)
  if (!shape.ok) return shape
  if (index === null) return fail('construction', 'multi-thumb-target-unavailable', 'Thumb target must exist.', { id })
  const ticks: number[] = []
  for (let near = Math.max(0, index - 1); near <= Math.min(values.length - 1, index + 1); near += 1) {
    const tick = range.tickOf(values[near] as string)
    if (tick === null) return offRange(range, values[near])
    ticks[near] = tick
  }
  const tick = ticks[index] as number, { lower, upper } = limitsOf(ticks, index, range.count, policies, values.length)
  return tick < lower || tick > upper ? outOfOrder() : ok(Object.freeze({ index, tick, lowerTick: lower, upperTick: upper }))
}

export function createMultiThumbSliderState<ID extends StableID>(
  thumbs: Sequence<ID>,
  range: QuantizedRange,
  values: readonly string[],
  current: NoInfer<ID> | null = null,
  policies: MultiThumbSliderPolicies = {},
): MultiThumbSliderState<ID> {
  return unwrap(tryCreateMultiThumbSliderState(thumbs, range, values, current, policies))
}

export function tryCreateMultiThumbSliderState<ID extends StableID>(
  thumbs: Sequence<ID>,
  range: QuantizedRange,
  values: readonly string[],
  current: NoInfer<ID> | null = null,
  policies: MultiThumbSliderPolicies = {},
): Result<MultiThumbSliderState<ID>> {
  const ticks = tryReadTicks(thumbs, range, values, policies)
  if (!ticks.ok) return ticks
  return current === null || thumbs.contains(current)
    ? ok(Object.freeze({ cursor: createCursorState(current), values: textsOf(range, ticks.value) }))
    : fail('construction', 'multi-thumb-cursor-outside-domain', 'Active thumb must exist.', { current })
}

export function applyMultiThumbSliderEvent<ID extends StableID>(
  thumbs: Sequence<ID>,
  range: QuantizedRange,
  state: MultiThumbSliderState<NoInfer<ID>>,
  event: MultiThumbSliderEvent<NoInfer<ID>>,
  policies: MultiThumbSliderPolicies = {},
): Result<MultiThumbSliderUpdate<ID>> {
  const { cursor: { current }, values } = state
  const read = tryReadTicks(thumbs, range, values, policies)
  if (!read.ok) return asTransitionRejection(read)
  if (current !== null && !thumbs.contains(current)) {
    return fail('transition-rejection', 'multi-thumb-cursor-outside-domain', 'Active thumb must exist.', { current })
  }
  if (event === 'next-thumb' || event === 'previous-thumb') {
    const next = event === 'next-thumb'
    const target = current === null ? thumbs.at(next ? 0 : thumbs.size - 1) : null
    const moved = current === null ? null : thumbs.move(current, next ? 1 : -1, 'wrap')
    const id = moved?.kind === 'found' ? moved.id : target
    return id === null || id === current ? createMachineUpdate(state) : focus(state, id)
  }
  const named = isThumbEvent<ID>(event)
  if (!named && event !== 'increment' && event !== 'decrement' && event !== 'home' && event !== 'end') {
    return fail('transition-rejection', 'invalid-multi-thumb-slider-event', 'A multi-thumb slider event must name a step or a thumb.', { event })
  }
  const id = named ? event.id : current
  if (id === null) return fail('transition-rejection', 'no-cursor', 'Multi-thumb change requires an active thumb.')
  const index = thumbs.indexOf(id)
  if (index === null) return fail('transition-rejection', 'multi-thumb-target-unavailable', 'Thumb target must exist.', { id })
  if (named && event.type === 'focus') return focus(state, id)
  if (named && !isTick(range, event.tick)) {
    return fail('transition-rejection', 'slider-tick-outside-range', 'A thumb goes only to a tick of the range.', {
      tick: event.tick, count: range.count,
    })
  }
  const ticks = read.value, tick = ticks[index] as number
  const { lower, upper } = limitsOf(ticks, index, range.count, policies)
  const next = Math.max(lower, Math.min(upper, named ? event.tick : moveTick(range, tick, event)))
  const changed = next === tick ? state : Object.freeze({
    cursor: state.cursor,
    values: Object.freeze(values.map((value, place) => place === index ? range.valueAt(next) as string : value)),
  })
  return id === current ? createMachineUpdate(changed) : focus(changed, id)
}

/** Puts the cursor on a thumb. The host moves the focus there, also when the cursor was on it already. */
function focus<ID extends StableID>(state: MultiThumbSliderState<ID>, id: ID): Result<MultiThumbSliderUpdate<ID>> {
  return createMachineUpdate(
    state.cursor.current === id ? state : Object.freeze({ cursor: createCursorState(id), values: state.values }),
    [{ type: 'focus', id }],
  )
}

function isThumbEvent<ID extends StableID>(event: unknown): event is Exclude<MultiThumbSliderEvent<ID>, string> {
  return typeof event === 'object' && event !== null && 'type' in event && 'id' in event
    && (event.type === 'focus' || (event.type === 'set-tick' && 'tick' in event))
}

/** The bounds of a thumb between its neighbors. `size` is given where `ticks` holds those three only. */
function limitsOf(
  ticks: readonly number[],
  index: number,
  count: number,
  { minGap = 0, allowCross = false }: MultiThumbSliderPolicies,
  size: number = ticks.length,
): { readonly lower: number; readonly upper: number } {
  return {
    lower: allowCross || index === 0 ? 0 : (ticks[index - 1] as number) + minGap,
    upper: allowCross || index === size - 1 ? count : (ticks[index + 1] as number) - minGap,
  }
}

function checkShape(thumbs: Sequence, values: readonly unknown[], { minGap = 0 }: MultiThumbSliderPolicies): Result<null> {
  if (values.length !== thumbs.size) {
    return fail('construction', 'thumb-value-count-mismatch', 'Every thumb requires one value.', { thumbs: thumbs.size, values: values.length })
  }
  return Number.isSafeInteger(minGap) && minGap >= 0
    ? ok(null)
    : fail('construction', 'invalid-thumb-gap', 'minGap must be a non-negative safe integer.', { minGap })
}

/** The ticks of values that are on the range, in order and with their gap. */
function tryReadTicks(
  thumbs: Sequence,
  range: QuantizedRange,
  values: readonly string[],
  policies: MultiThumbSliderPolicies,
): Result<readonly number[]> {
  const shape = checkShape(thumbs, values, policies)
  if (!shape.ok) return shape
  const { minGap = 0, allowCross = false } = policies, ticks: number[] = []
  for (const value of values) {
    const tick = range.tickOf(value), before = ticks.at(-1)
    if (tick === null) return offRange(range, value)
    if (!allowCross && before !== undefined && before + minGap > tick) return outOfOrder()
    ticks.push(tick)
  }
  return ok(ticks)
}

function offRange({ lower, upper, step }: QuantizedRange, value: unknown) {
  return fail('construction', 'slider-value-off-range', 'Every thumb must have a value of the range.', { value, lower, upper, step })
}

function outOfOrder() {
  return fail('construction', 'thumb-order-violation', 'Thumb values must preserve order and minimum gap.')
}

function textsOf(range: QuantizedRange, ticks: readonly number[]): readonly string[] {
  return Object.freeze(ticks.map((tick) => range.valueAt(tick) as string))
}

/**
 * The nearest values on the range that keep the order and the gap. A thumb gives way to the ones before it, and all of
 * them move down where the upper end leaves too little room. A thumb without a value starts as low as it can.
 */
function placeThumbs(
  { thumbs, range, policies }: MultiThumbSliderSetup<StableID>,
  values: readonly (string | undefined)[],
): Result<readonly string[]> {
  const shape = checkShape(thumbs, values, policies)
  if (!shape.ok) return shape
  const { minGap = 0, allowCross = false } = policies, ticks: number[] = []
  for (const value of values) {
    const tick = value === undefined ? 0 : range.nearestTick(value, 'upper'), before = ticks.at(-1)
    if (tick === null) return fail('construction', 'invalid-decimal', 'Every thumb value must be a decimal text.', { value })
    ticks.push(allowCross || before === undefined ? tick : Math.max(tick, before + minGap))
  }
  if (!allowCross) {
    for (let index = ticks.length - 1, limit = range.count; index >= 0 && (ticks[index] as number) > limit; index -= 1, limit -= minGap) {
      ticks[index] = limit
    }
  }
  return ok(textsOf(range, ticks))
}

/** What an owner can change while the control is in use. What it leaves out takes its default. */
export interface MultiThumbSliderConfiguration<ID extends StableID = StableID> extends BoundedRangeInput, InteractionStateInput {
  readonly thumbs: readonly ID[]
  readonly policies?: MultiThumbSliderPolicies
}

/**
 * What the owner holds now, as decimal text for each thumb. The values are given exactly when the control was created
 * with them. Where they are not on the range, in order or far enough apart, the nearest ones that are take their place,
 * and the owner hears which.
 */
export interface MultiThumbSliderControlledValues { readonly values?: readonly string[] }

export interface MultiThumbSliderControllerOptions<ID extends StableID = StableID>
  extends MultiThumbSliderConfiguration<ID>, MultiThumbSliderControlledValues {
  /** The values at the start. By default every thumb is as low as the gap lets it be. */
  readonly defaultValues?: readonly string[]
  /** The thumb that the keys move at the start. Defaults to the first. */
  readonly defaultHighlightedValue?: ID | null
  readonly onValuesChange?: (values: readonly string[]) => void
}

/** A slider with several thumbs, without a screen. */
export interface MultiThumbSliderController<ID extends StableID, Input, Effect> extends ConfiguredController<
  MultiThumbSliderConfiguration<ID>, MultiThumbSliderState<ID>, MultiThumbSliderEvent<ID>, Input, Effect, MultiThumbSliderControlledValues
> {
  /** The range that is in place now. */
  readonly range: QuantizedRange
  /** The thumbs that are in place now. */
  readonly domain: Sequence<ID>
  /** How far a thumb can go now. Null for one that the slider does not have. */
  getThumbBounds(id: ID): MultiThumbSliderThumbBounds | null
  /**
   * The thumb that a press on the track takes. `tick` is where the press began and `toward` where the pointer is now.
   * It is the nearest thumb, and of two that are equally near the highlighted one. Of thumbs that stand on one tick it
   * is the one that can move to the side of the pointer. Null while the pointer is on that tick too, so ask again once
   * it has moved.
   */
  getPressedThumb(tick: number, toward?: number): ID | null
}

interface MultiThumbSliderSetup<ID extends StableID> {
  readonly thumbs: Sequence<ID>
  readonly range: QuantizedRange
  readonly policies: MultiThumbSliderPolicies
}

export function createMultiThumbSliderController<ID extends StableID, Input, Effect>(
  options: MultiThumbSliderControllerOptions<ID>,
  host: ControlHost<Input, MultiThumbSliderEvent<ID>, MultiThumbSliderCommand<ID>, Effect, MultiThumbSliderState<ID>>,
): Result<MultiThumbSliderController<ID, Input, Effect>> {
  const { values, defaultValues, defaultHighlightedValue } = options
  const controlled = values !== undefined
  const created: Result<ConfiguredRuntime<
    MultiThumbSliderConfiguration<ID>, MultiThumbSliderSetup<ID>, MultiThumbSliderState<ID>, MultiThumbSliderEvent<ID>, Input, Effect,
    MultiThumbSliderControlledValues
  >> = createConfiguredController<
    MultiThumbSliderConfiguration<ID>, MultiThumbSliderSetup<ID>, MultiThumbSliderState<ID>, MultiThumbSliderEvent<ID>,
    MultiThumbSliderCommand<ID>, Input, Effect, MultiThumbSliderControlledValues
  >({
    name: 'multi-thumb-slider',
    prepare: tryMultiThumbSliderSetup,
    create: (setup) => {
      const { thumbs, range, policies } = setup
      const placed = placeThumbs(setup, values ?? defaultValues ?? thumbs.ids.map(() => undefined))
      return placed.ok
        ? tryCreateMultiThumbSliderState(thumbs, range, placed.value, defaultHighlightedValue === undefined ? thumbs.at(0) : defaultHighlightedValue, policies)
        : placed
    },
    values: {
      values: {
        controlled,
        read: (state) => state.values,
        same: sameValues,
        notify: (next) => { options.onValuesChange?.(next) },
        yields: true,
      },
    },
    intent: multiThumbSliderIntent,
    apply: ({ thumbs, range, policies }, state, event) => applyMultiThumbSliderEvent(thumbs, range, state, event, policies),
    reconcile: (_setup, previous, proposed) => {
      if (!controlled) return ok(proposed)
      return ok(previous.cursor === proposed.cursor ? previous : Object.freeze({ cursor: proposed.cursor, values: previous.values }))
    },
    synchronize: (setup, state, { values: next }) => {
      const { thumbs } = setup, before = created.ok ? created.value.setup().thumbs : thumbs
      // A thumb keeps its value when others come or go.
      const placed = placeThumbs(setup, next ?? thumbs.ids.map((id) => state.values[before.indexOf(id) ?? -1]))
      if (!placed.ok) return placed
      const cursor = state.cursor.current === null ? state.cursor : reconcileCursor(state.cursor, thumbs, 'first')
      return createMachineUpdate(cursor === state.cursor && sameTexts(state.values, placed.value)
        ? state
        : Object.freeze({ cursor, values: placed.value }))
    },
  }, options, host)
  if (!created.ok) return created
  const { controller, setup } = created.value
  return ok(Object.freeze({
    ...controller,
    get range() { return setup().range },
    get domain() { return setup().thumbs },
    getThumbBounds: (id: ID) => {
      const { thumbs, range, policies } = setup()
      const bounds = getMultiThumbSliderThumbBounds(thumbs, range, controller.getSnapshot().state, id, policies)
      return bounds.ok ? bounds.value : null
    },
    getPressedThumb: (tick: number, toward: number = tick) => {
      const { thumbs, range, policies: { allowCross = false } } = setup(), { state } = controller.getSnapshot()
      const index = pressedThumb(
        state.values.map((value) => range.tickOf(value) as number),
        { current: state.cursor.current === null ? null : thumbs.indexOf(state.cursor.current), tick, toward, allowCross },
      )
      return index === null ? null : thumbs.at(index)
    },
  }))
}

function tryMultiThumbSliderSetup<ID extends StableID>(configuration: MultiThumbSliderConfiguration<ID>): Result<MultiThumbSliderSetup<ID>> {
  const thumbs = tryCreateSequence(configuration.thumbs)
  if (!thumbs.ok) return thumbs
  const range = tryCreateBoundedRange(configuration)
  if (!range.ok) return range
  const { policies = {} } = configuration, { minGap = 0, allowCross = false } = policies, { count } = range.value
  return !allowCross && minGap * (thumbs.value.size - 1) > count
    ? fail('construction', 'invalid-thumb-gap', 'The thumbs and the gaps between them must fit in the range.', {
      minGap, thumbs: thumbs.value.size, count,
    })
    : ok({ thumbs: thumbs.value, range: range.value, policies })
}

/** Choosing a thumb changes nothing, so a read-only slider allows it. */
function multiThumbSliderIntent(event: MultiThumbSliderEvent): InteractionIntent {
  return event === 'next-thumb' || event === 'previous-thumb' || (typeof event === 'object' && event.type === 'focus') ? 'navigate' : 'mutate'
}

function pressedThumb(
  ticks: readonly number[],
  { current, tick, toward, allowCross }: {
    readonly current: number | null
    readonly tick: number
    readonly toward: number
    readonly allowCross: boolean
  },
): number | null {
  const distances = ticks.map((at) => Math.abs(at - tick))
  const least = distances.reduce((nearest, distance) => Math.min(nearest, distance), Number.POSITIVE_INFINITY)
  const taken = current !== null && distances[current] === least ? current : distances.indexOf(least)
  if (taken < 0) return null
  const at = ticks[taken] as number, first = ticks.indexOf(at), last = ticks.lastIndexOf(at)
  if (allowCross || first === last) return taken
  return toward === at ? null : toward < at ? first : last
}

function sameTexts(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((text, index) => text === right[index])
}

function sameValues(left: readonly string[], right: readonly string[]): boolean {
  return left.length === right.length && left.every((text, index) => sameDecimal(text, right[index] as string))
}
