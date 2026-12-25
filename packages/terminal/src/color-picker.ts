import type { Result } from '@sectile/core'
import { createFacadeConnection, type FacadeConnection } from '@sectile/core/adapter-runtime'
import {
  createColorPickerController,
  formatColorValue,
  getColorPickerText,
  type ColorPickerConfiguration,
  type ColorPickerControlledValues,
  type ColorPickerController,
  type ColorPickerControllerOptions,
  type ColorPickerEvent,
  type ColorPickerState,
} from '@sectile/core/color-picker'
import { unwrap } from '@sectile/core/result'
import { unsupportedKey } from './choice/terminal-choice.js'
import { TerminalConfiguredControl, type TerminalConfiguredConnection } from './composite/terminal-control.js'
import type { TerminalKeyboardInput } from './keyboard.js'

export type { ColorPickerConfiguration, ColorPickerControlledValues } from '@sectile/core/color-picker'

export interface ColorPickerOptions extends ColorPickerControllerOptions {
  readonly onUpdate?: () => void
}

export type ColorPickerValueChangeHandler = NonNullable<ColorPickerOptions['onValueChange']>
export type ColorPickerDraftChangeHandler = NonNullable<ColorPickerOptions['onDraftChange']>
export type ColorPickerFormatChangeHandler = NonNullable<ColorPickerOptions['onFormatChange']>
export type ColorPickerUpdateHandler = NonNullable<ColorPickerOptions['onUpdate']>

export interface ColorPickerConnection extends TerminalConfiguredConnection<
  ColorPickerEvent, ColorPickerState, ColorPickerConfiguration, ColorPickerControlledValues
> {
  /** The text to show, which is the typed one until it is committed or given up. */
  getText(): string
  getCSSColor(): string
  /** Takes the whole text of the field, as a line editor has it. */
  handleTextInput(text: string): boolean
}

export function createColorPicker(options: ColorPickerOptions = {}): FacadeConnection<ColorPickerConnection> {
  return unwrap(tryCreateColorPicker(options))
}

export function tryCreateColorPicker(options: ColorPickerOptions = {}): Result<FacadeConnection<ColorPickerConnection>> {
  return createFacadeConnection(options, (connected: ColorPickerOptions): Result<ColorPickerConnection> => {
    const controller = createColorPickerController<TerminalKeyboardInput>(connected, {
      toEvent: toColorPickerEvent, toEffect: (command) => command, unsupported: unsupportedKey,
    })
    return controller.ok
      ? { ok: true, value: new TerminalColorPicker({ ...connected, controller: controller.value }, toColorPickerEvent) }
      : controller
  })
}

function toColorPickerEvent({ key, altKey, ctrlKey }: TerminalKeyboardInput, { draft }: ColorPickerState): ColorPickerEvent | null {
  if (altKey === true || ctrlKey === true) return null
  switch (key) {
    case 'up': return 'increment'
    case 'down': return 'decrement'
    case 'left': return 'previous-channel'
    case 'right': return 'next-channel'
    case 'enter': return 'commit'
    // Without a typed text the key is for what is around the control.
    case 'escape': return draft === null ? null : 'cancel'
    default: return null
  }
}

class TerminalColorPicker
  extends TerminalConfiguredControl<
    ColorPickerEvent, ColorPickerState, never, ColorPickerConfiguration, ColorPickerControlledValues, ColorPickerController<TerminalKeyboardInput>
  >
  implements ColorPickerConnection {
  public getText(): string { return getColorPickerText(this.getSnapshot().state) }
  public getCSSColor(): string { return unwrap(formatColorValue(this.getSnapshot().state.value, 'rgb')) }
  public handleTextInput(text: string): boolean { return this.handleEvent({ type: 'input', text }) }
}
