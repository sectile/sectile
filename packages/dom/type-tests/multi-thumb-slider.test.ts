import { unwrap } from '@sectile/core/result'
import type { Sequence } from '@sectile/core/sequence'
import {
  connectMultiThumbSlider,
  createMultiThumbSliderController,
  getMultiThumbSliderThumbAttributes,
} from '@sectile/dom/multi-thumb-slider'
declare const root: HTMLElement, thumb: HTMLElement
const controller = unwrap(createMultiThumbSliderController({
  thumbs: ['low', 'high'] as const, min: '0', max: '10', step: '1', defaultValues: ['2', '8'],
  getThumbLabel: (id) => id, formatValue: (value, id) => value + id,
}))
getMultiThumbSliderThumbAttributes(controller, 'low')
// @ts-expect-error A thumb must be part of the canonical domain.
getMultiThumbSliderThumbAttributes(controller, 'missing')
const connection = connectMultiThumbSlider({ controller, root })
const connectedDomain: Sequence<'low' | 'high'> = connection.domain; void connectedDomain
connection.setThumbAttributes(thumb, 'high')
// @ts-expect-error A thumb must be part of the canonical domain.
connection.setThumbAttributes(thumb, 'missing')
