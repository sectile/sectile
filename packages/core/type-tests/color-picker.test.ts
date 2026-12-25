import {
  createColorPickerController, createColorPickerState, getColorAreaValue, getColorCoordinates, reconcileColorPickerState, setColorCoordinate,
  type ColorPickerController, type ColorPickerState, type ColorSource,
} from '@sectile/core/color-picker'
import { unwrap } from '@sectile/core/result'

const source: ColorSource = { format: 'hsv', hue: 120, saturation: 0, value: 0 }
const state: ColorPickerState = createColorPickerState({ value: '#000000', source })
getColorAreaValue(state)
getColorCoordinates({ value: state.value }, 'hsl')
reconcileColorPickerState(state, { value: '#000000' })
setColorCoordinate(state, { format: 'hsv', coordinate: 'hue', value: 10 })

declare const host: Parameters<typeof createColorPickerController<string>>[1]
const controller: ColorPickerController<string> = unwrap(createColorPickerController({ value: '#000000', onValueChange: ({ red }) => { red.toFixed() } }, host))
controller.syncControlledValues({ value: { red: 0, green: 0, blue: 0, alpha: 255 } })
controller.configure({ allowAlpha: true, channelStep: 5 }, { value: '#000000' })

// @ts-expect-error A source has every coordinate of its model.
const partial: ColorSource = { format: 'hsv', hue: 120 }
// @ts-expect-error Hexadecimal text has no coordinates.
setColorCoordinate(state, { format: 'hex', coordinate: 'red', value: 10 })
// @ts-expect-error A person always has a color.
controller.handleEvent({ type: 'set-color', value: null })
void partial
