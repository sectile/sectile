import type { QuantizedRange } from '../../../structures/range.js'
import type { Sequence } from '../../../structures/sequence.js'
import type {
  MultiThumbSliderCommand,
  MultiThumbSliderEvent,
  MultiThumbSliderPolicies,
  MultiThumbSliderState,
} from '../../../multi-thumb-slider.js'
import type { StableID } from '../../../shared.js'
import { listReferenceValues } from './slider.reference.js'

export type ReferenceMultiThumbSliderResult<ID extends StableID> =
  | { readonly ok: true; readonly value: { readonly state: MultiThumbSliderState<ID>; readonly commands: readonly MultiThumbSliderCommand<ID>[] } }
  | { readonly ok: false; readonly errorClass: string; readonly errorCode: string }

export function createReferenceMultiThumbSliderState<ID extends StableID>(
  current: ID | null,
  values: readonly string[],
): MultiThumbSliderState<ID> {
  return Object.freeze({ cursor: Object.freeze({ current }), values: Object.freeze([...values]) })
}

/** Tries every value of the range for the thumb that moves and keeps the allowed one that is nearest to the target. */
export function applyReferenceMultiThumbSliderEvent<ID extends StableID>(
  thumbs: Sequence<ID>,
  range: QuantizedRange,
  state: MultiThumbSliderState<ID>,
  event: MultiThumbSliderEvent<ID>,
  policies: MultiThumbSliderPolicies = {},
): ReferenceMultiThumbSliderResult<ID> {
  const { cursor: { current }, values } = state, texts = listReferenceValues(range)
  if (event === 'next-thumb' || event === 'previous-thumb') {
    // The thumbs in the order in which this event reaches them, over and over again.
    const order = event === 'next-thumb' ? [...thumbs.ids] : [...thumbs.ids].reverse()
    const id = current === null ? order[0] : [...order, ...order][order.indexOf(current) + 1]
    return id === undefined || id === current ? accepted(state) : accepted(createReferenceMultiThumbSliderState(id, values), id)
  }
  const id = typeof event === 'object' && event !== null ? event.id : current
  if (typeof event !== 'object' && !['increment', 'decrement', 'home', 'end'].includes(event)) {
    return rejected('invalid-multi-thumb-slider-event')
  }
  if (id === null) return rejected('no-cursor')
  if (!thumbs.ids.includes(id)) return rejected('multi-thumb-target-unavailable')
  if (typeof event === 'object' && event.type === 'focus') return accepted(createReferenceMultiThumbSliderState(id, values), id)

  const index = thumbs.ids.indexOf(id), from = texts.indexOf(values[index] as string)
  if (typeof event === 'object' && texts[event.tick] === undefined) return rejected('slider-tick-outside-range')
  const target = typeof event === 'object'
    ? event.tick
    : { increment: from + 1, decrement: from - 1, home: 0, end: texts.length - 1 }[event]
  const allowed = texts.flatMap((text, tick) => {
    const moved = values.map((value, place) => place === index ? tick : texts.indexOf(value))
    return policies.allowCross === true || moved.every((at, place) => place === 0 || at - (moved[place - 1] as number) >= (policies.minGap ?? 0))
      ? [{ text, distance: Math.abs(tick - target) }]
      : []
  }).sort((left, right) => left.distance - right.distance)
  const next = createReferenceMultiThumbSliderState(id, values.map((value, place) => place === index ? (allowed[0]?.text ?? value) : value))
  return id === current ? accepted(next) : accepted(next, id)
}

function accepted<ID extends StableID>(state: MultiThumbSliderState<ID>, focused?: ID): ReferenceMultiThumbSliderResult<ID> {
  return { ok: true, value: { state, commands: focused === undefined ? [] : [{ type: 'focus', id: focused }] } }
}

function rejected<ID extends StableID>(errorCode: string): ReferenceMultiThumbSliderResult<ID> {
  return { ok: false, errorClass: 'transition-rejection', errorCode }
}
