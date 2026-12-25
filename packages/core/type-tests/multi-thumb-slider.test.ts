import { createSequence } from '@sectile/core/sequence'
import { createRange } from '@sectile/core/range'
import {
  createMultiThumbSliderController,
  createMultiThumbSliderState,
  getMultiThumbSliderThumbBounds,
} from '@sectile/core/multi-thumb-slider'
import { unwrap } from '@sectile/core/result'
const domain = createSequence(['low', 'high'] as const), range = createRange({ origin: '0', step: '1', count: 10 })
const state = createMultiThumbSliderState(domain, range, ['2', '8'])
getMultiThumbSliderThumbBounds(domain, range, state, 'low')
// @ts-expect-error Domain identity determines valid thumb identifiers.
getMultiThumbSliderThumbBounds(domain, range, state, 'missing')
// @ts-expect-error A value is a decimal text, because a tick means another value on another range.
createMultiThumbSliderState(domain, range, [2, 8])

const controller = unwrap(createMultiThumbSliderController({ thumbs: ['low', 'high'] as const, min: '0', max: '10', step: '1' }, {
  toEvent: (key: 'right') => key === 'right' ? 'increment' : null,
  toEffect: (command) => command.id,
  unsupported: () => ({ class: 'transition-rejection', code: 'invalid-multi-thumb-slider-event', message: '' }),
  publishEffect: (id: 'low' | 'high') => { void id },
}))
const pressed: 'low' | 'high' | null = controller.getPressedThumb(4)
controller.handleEvent({ type: 'focus', id: pressed ?? 'low' })
// @ts-expect-error The controller knows its thumbs.
controller.getThumbBounds('missing')
