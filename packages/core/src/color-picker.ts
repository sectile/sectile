import { formatColorText, parseColorText } from './editing/color-text.js'
import type { InteractionIntent } from './interaction.js'
import { fail, ok } from './internal/kernel/foundation.js'
import { createMachineUpdate, type MachineUpdate } from './internal/kernel/machine.js'
import { createConfiguredController, type ConfiguredController, type ControlHost } from './owned-controller.js'
import { unwrap } from './result.js'
import type { Result } from './shared.js'
import {
  deviceCmykToSrgb,
  hslToHsv,
  hslToSrgb,
  hsvToHsl,
  hsvToSrgb,
  OKLCH_CHROMA_LIMIT,
  oklchToSrgb,
  reduceOklchChroma,
  rgba8ToSrgb,
  srgbToDeviceCmyk,
  srgbToHsl,
  srgbToHsv,
  srgbToOklch,
  srgbToRgba8,
  tryCreateRgba8,
  type DeviceCmykColor,
  type HslColor,
  type HsvColor,
  type OklchColor,
  type Rgba8,
  type SrgbColor,
} from './structures/color.js'

export type ColorChannel = 'red' | 'green' | 'blue' | 'alpha'
export type ColorFormat = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'cmyk' | 'oklch'
export type ColorModel = Exclude<ColorFormat, 'hex'>
export type ColorCoordinate = ColorChannel | 'hue' | 'saturation' | 'lightness' | 'value' | 'cyan' | 'magenta' | 'yellow' | 'black' | 'chroma'

export interface ColorCoordinateValue {
  readonly coordinate: ColorCoordinate
  readonly label: string
  /** Rounded to the decimals of the step. */
  readonly value: number
  readonly min: number
  readonly max: number
  readonly step: number
  readonly unit: '' | '%' | '°'
}

export interface ColorCoordinateEdit {
  readonly format: ColorModel
  readonly coordinate: ColorCoordinate
  readonly value: number
}

export interface ColorAreaValue {
  /** Saturation in the inclusive 0..1 interval. */
  readonly x: number
  /** Brightness in the inclusive 0..1 interval. */
  readonly y: number
  readonly hue: number
  /** Opacity in the inclusive 0..1 interval. */
  readonly alpha: number
}

/** Integer RGBA channels in the inclusive 0..255 interval. */
export type ColorValue = Rgba8

/**
 * The numbers that a color was made from, in the model that it was edited in. Integer channels hold neither a small step
 * of these numbers nor the hue of a gray. An OKLCH chroma may be more than sRGB can show at the lightness and hue: the
 * color then has as much of it as there is, and gets the rest back with another lightness or hue.
 */
export type ColorSource =
  | { readonly format: 'hsl' } & Omit<HslColor, 'alpha'>
  | { readonly format: 'hsv' } & Omit<HsvColor, 'alpha'>
  | { readonly format: 'cmyk' } & Omit<DeviceCmykColor, 'alpha'>
  | { readonly format: 'oklch' } & Omit<OklchColor, 'alpha'>

/** A color together with the numbers that it was made from, if they are known. */
export interface EditedColor {
  readonly value: ColorValue
  readonly source?: ColorSource | null
}

export interface ColorPickerState extends EditedColor {
  readonly source: ColorSource | null
  readonly draft: string | null
  readonly format: ColorFormat
  readonly channel: ColorChannel
}

export interface ColorPickerStateInput {
  readonly value?: ColorValue | string | undefined
  readonly source?: ColorSource | null | undefined
  readonly draft?: string | null | undefined
  readonly format?: ColorFormat | undefined
  readonly channel?: ColorChannel | undefined
}

export interface ColorPickerPolicies {
  /** Whether a color can be translucent. Every color is opaque otherwise. */
  readonly allowAlpha?: boolean
  /** How far one step moves a color channel, of 255. */
  readonly channelStep?: number
  /** How far one step moves the alpha channel, of 255. */
  readonly alphaStep?: number
}

export type ColorPickerEvent =
  | 'commit' | 'cancel' | 'increment' | 'decrement' | 'next-channel' | 'previous-channel'
  | { readonly type: 'input'; readonly text: string }
  | { readonly type: 'set-color'; readonly value: ColorValue | string }
  /** Takes a color without its opacity, as from a control that knows none. */
  | { readonly type: 'set-rgb'; readonly value: ColorValue | string }
  | { readonly type: 'set-channel'; readonly channel: ColorChannel; readonly value: number }
  | { readonly type: 'set-coordinate' } & ColorCoordinateEdit
  | { readonly type: 'set-area'; readonly x: number; readonly y: number }
  | { readonly type: 'set-hue'; readonly value: number }
  | { readonly type: 'set-alpha'; readonly value: number }
  | { readonly type: 'focus-channel'; readonly channel: ColorChannel }
  | { readonly type: 'set-format'; readonly format: ColorFormat }

export type ColorPickerUpdate = MachineUpdate<ColorPickerState, never>

/** What an application can change while the color picker is in use. What it leaves out takes its default. */
export interface ColorPickerConfiguration extends ColorPickerPolicies {
  readonly disabled?: boolean
  readonly readOnly?: boolean
}

export interface ColorPickerControlledValues {
  /** A translucent color becomes opaque where no color can be translucent, and its owner hears of that. */
  readonly value?: ColorValue | string
  readonly draft?: string | null
  readonly format?: ColorFormat
}

export interface ColorPickerControllerOptions extends ColorPickerConfiguration, ColorPickerControlledValues {
  readonly defaultValue?: ColorValue | string
  readonly defaultDraft?: string | null
  readonly defaultFormat?: ColorFormat
  readonly onValueChange?: (value: ColorValue) => void
  readonly onDraftChange?: (draft: string | null) => void
  readonly onFormatChange?: (format: ColorFormat) => void
}

/** A color picker without a screen. */
export type ColorPickerController<Input> = ConfiguredController<
  ColorPickerConfiguration, ColorPickerState, ColorPickerEvent, Input, never, ColorPickerControlledValues
>

interface ColorPickerSetup {
  readonly policies: ColorPickerPolicies
  readonly editable: boolean
}

type SourceFormat = ColorSource['format']
type Components = Readonly<Partial<Record<ColorCoordinate, number>>>

interface Axis extends Pick<ColorCoordinateValue, 'coordinate' | 'label' | 'max' | 'step' | 'unit'> {
  /** How many of its shown units one of the units of the model has. */
  readonly scale: number
}

const CHANNELS: readonly ColorChannel[] = ['red', 'green', 'blue', 'alpha']
const HUE: Axis = { coordinate: 'hue', label: 'Hue', max: 360, step: 1, unit: '°', scale: 1 }
const RGB = { max: 255, step: 1, unit: '', scale: 1 } as const, PERCENT = { max: 100, step: 1, unit: '%', scale: 100 } as const
const SATURATION: Axis = { ...PERCENT, coordinate: 'saturation', label: 'Saturation' }
const LIGHTNESS: Axis = { ...PERCENT, coordinate: 'lightness', label: 'Lightness' }
const ALPHA: Axis = { ...PERCENT, coordinate: 'alpha', label: 'Alpha' }
const AXES: Readonly<Record<ColorModel, readonly Axis[]>> = {
  rgb: [
    { ...RGB, coordinate: 'red', label: 'Red' },
    { ...RGB, coordinate: 'green', label: 'Green' },
    { ...RGB, coordinate: 'blue', label: 'Blue' },
  ],
  hsl: [HUE, SATURATION, LIGHTNESS],
  hsv: [HUE, SATURATION, { ...PERCENT, coordinate: 'value', label: 'Value' }],
  cmyk: [
    { ...PERCENT, coordinate: 'cyan', label: 'Cyan' },
    { ...PERCENT, coordinate: 'magenta', label: 'Magenta' },
    { ...PERCENT, coordinate: 'yellow', label: 'Yellow' },
    { ...PERCENT, coordinate: 'black', label: 'Black' },
  ],
  oklch: [
    { ...LIGHTNESS, step: 0.1 },
    { coordinate: 'chroma', label: 'Chroma', max: OKLCH_CHROMA_LIMIT, step: 0.001, unit: '', scale: 1 },
    { ...HUE, step: 0.1 },
  ],
}

const FROM_SRGB: Readonly<Record<SourceFormat, (color: SrgbColor) => Components>> = {
  hsl: (color) => srgbToHsl(color) as Components,
  hsv: (color) => srgbToHsv(color) as Components,
  cmyk: (color) => srgbToDeviceCmyk(color) as Components,
  oklch: (color) => srgbToOklch(color) as Components,
}
const TO_SRGB: Readonly<Record<SourceFormat, (components: Components) => SrgbColor>> = {
  hsl: (components) => hslToSrgb(components as HslColor),
  hsv: (components) => hsvToSrgb(components as HsvColor),
  cmyk: (components) => deviceCmykToSrgb(components as DeviceCmykColor),
  oklch: (components) => unwrap(oklchToSrgb(components as OklchColor, 'reduce-chroma')),
}

export function createColorValue(red: number, green: number, blue: number, alpha = 255): ColorValue {
  return unwrap(tryCreateColorValue(red, green, blue, alpha))
}

export function tryCreateColorValue(red: number, green: number, blue: number, alpha = 255): Result<ColorValue> {
  return tryCreateRgba8(red, green, blue, alpha)
}

export function parseColorValue(text: string): Result<ColorValue> { return parseColorText(text) }

export function formatColorValue(value: ColorValue, format: ColorFormat = 'hex'): Result<string> { return formatColorText(value, format) }

/** The text of a color picker: the one that is being typed, or that of its color. */
export function getColorPickerText({ value, draft, format }: Pick<ColorPickerState, 'value' | 'draft' | 'format'>): string {
  return draft ?? unwrap(formatColorValue(value, format))
}

export function getColorAreaValue(color: EditedColor): Result<ColorAreaValue> {
  const checked = checkColor(color)
  if (!checked.ok) return checked
  const { hue, saturation, value } = readModel(checked.value, 'hsv') as Omit<HsvColor, 'alpha'>
  return ok(Object.freeze({ x: saturation, y: value, hue, alpha: checked.value.value.alpha / 255 }))
}

/** The numbers of a color in a model. Those that it was made from come back as they were. */
export function getColorCoordinates(color: EditedColor, format: ColorFormat): Result<readonly ColorCoordinateValue[]> {
  const checked = checkColor(color)
  if (!checked.ok) return checked
  if (!isFormat(format)) return fail('construction', 'color-format-invalid', 'Color format is unsupported.')
  if (format === 'hex') return ok(Object.freeze([]))
  const components = { ...readModel(checked.value, format), alpha: checked.value.value.alpha / 255 }
  return ok(Object.freeze([...AXES[format], ALPHA].map(({ scale, ...axis }) => Object.freeze({
    ...axis, min: 0,
    value: Number(((components[axis.coordinate] as number) * scale).toFixed(axis.step < 0.01 ? 3 : axis.step < 1 ? 1 : 0)),
  }))))
}

/** Puts another number in the place of one that a color has in a model, and keeps the others as they are. */
export function setColorCoordinate(color: EditedColor, { format, coordinate, value: next }: ColorCoordinateEdit): Result<Required<EditedColor>> {
  const checked = checkColor(color)
  if (!checked.ok) return checked
  if (!isFormat(format) || (format as ColorFormat) === 'hex') return fail('construction', 'color-format-invalid', 'Color format has no coordinates.')
  if (!Number.isFinite(next)) {
    return fail('construction', 'color-coordinate-invalid', 'Color coordinates must be finite numbers.', { format, coordinate, value: next })
  }
  const axis = [...AXES[format], ALPHA].find((entry) => entry.coordinate === coordinate), { value, source } = checked.value
  if (axis === undefined || next < 0 || next > axis.max) {
    return fail('construction', 'color-coordinate-out-of-range', 'Color coordinate is unavailable or outside its supported range.', { format, coordinate, value: next })
  }
  if (coordinate === 'alpha') return ok({ value: withChannel(value, 'alpha', Math.round(next / axis.scale * 255)), source })
  if (format === 'rgb') return ok(keepSource(checked.value, withChannel(value, coordinate as ColorChannel, Math.round(next))))
  const components = { ...readModel(checked.value, format, coordinate !== 'chroma'), [coordinate]: next / axis.scale }
  // The chroma that a person sets stops where sRGB does. The one that they set before waits for its lightness or hue.
  return ok(colorOf(coordinate === 'chroma' ? reduce(components) : components, format, value.alpha))
}

export function createColorPickerState(input: ColorPickerStateInput = {}, policies: ColorPickerPolicies = {}): ColorPickerState {
  return unwrap(tryCreateColorPickerState(input, policies))
}

/** Without translucent colors the color becomes opaque, and the alpha channel is not the current one. */
export function tryCreateColorPickerState(input: ColorPickerStateInput = {}, policies: ColorPickerPolicies = {}): Result<ColorPickerState> {
  const checkedPolicies = checkPolicies(policies)
  if (!checkedPolicies.ok) return checkedPolicies
  const { value = OPAQUE_BLACK, source = null, draft = null, format = 'hex', channel = 'red' } = input
  const read = readColor(value)
  if (!read.ok) return read
  if (!isFormat(format)) return fail('construction', 'color-format-invalid', 'Color format is unsupported.')
  if (!CHANNELS.includes(channel)) return fail('construction', 'color-channel-invalid', 'Color channel is unsupported.')
  if (draft !== null && typeof draft !== 'string') return fail('construction', 'color-draft-invalid', 'Color draft must be text or null.')
  const color = checkColor({ value: limitAlpha(read.value, policies), source })
  if (!color.ok) return color
  return ok(Object.freeze({ ...color.value, draft, format, channel: channel === 'alpha' && policies.allowAlpha !== true ? 'red' : channel }))
}

/** Takes the values that are given, and keeps the others. A color that stays the same keeps the numbers that it was made from. */
export function reconcileColorPickerState(
  previous: ColorPickerState, input: ColorPickerStateInput, policies: ColorPickerPolicies = {},
): Result<ColorPickerState> {
  const { value = previous.value, draft = previous.draft, format = previous.format, channel = previous.channel } = input
  const read = readColor(value)
  if (!read.ok) return read
  const { source = sameRGB(read.value, previous.value) ? previous.source : null } = input
  const next = tryCreateColorPickerState({ value: read.value, source, draft, format, channel }, policies)
  return next.ok ? ok(change(previous, next.value)) : next
}

export function applyColorPickerEvent(state: ColorPickerState, event: ColorPickerEvent, policies: ColorPickerPolicies = {}): Result<ColorPickerUpdate> {
  const checked = reconcileColorPickerState(state, {}, policies)
  if (!checked.ok) return reject(checked)
  const current = checked.value, { value, format, draft, channel } = current
  if (event === 'cancel') return update(current, { draft: null })
  if (event === 'commit') {
    // The text of the color itself says nothing new.
    if (draft === null || draft === unwrap(formatColorValue(value, format))) return update(current, { draft: null })
    return setColor(current, parseColorValue(draft), policies)
  }
  if (event === 'increment' || event === 'decrement') {
    const { channelStep = 1, alphaStep = 17 } = policies, step = channel === 'alpha' ? alphaStep : channelStep
    const next = Math.min(255, Math.max(0, value[channel] + (event === 'increment' ? step : -step)))
    return setColor(current, ok(withChannel(value, channel, next)), policies)
  }
  if (event === 'next-channel' || event === 'previous-channel') {
    const count = policies.allowAlpha === true ? 4 : 3, step = event === 'next-channel' ? 1 : count - 1
    return update(current, { channel: CHANNELS[(CHANNELS.indexOf(channel) + step) % count] as ColorChannel })
  }
  switch (event?.type) {
    case 'input':
      return typeof event.text === 'string'
        ? update(current, { draft: event.text })
        : fail('transition-rejection', 'color-draft-invalid', 'Color draft must be text or null.')
    case 'set-color': return setColor(current, readColor(event.value), policies)
    case 'set-rgb': {
      const read = readColor(event.value)
      return setColor(current, read.ok ? ok(withChannel(read.value, 'alpha', value.alpha)) : read, policies)
    }
    case 'set-channel': {
      const allowed = checkChannel(event.channel, policies)
      if (!allowed.ok) return allowed
      if (!Number.isInteger(event.value) || event.value < 0 || event.value > 255) {
        return fail('transition-rejection', 'color-channel-out-of-range', 'Color channels must be integers from 0 through 255.')
      }
      return setColor(change(current, { channel: event.channel }), ok(withChannel(value, event.channel, event.value)), policies)
    }
    case 'set-coordinate': {
      const allowed = event.coordinate === 'alpha' ? checkChannel('alpha', policies) : ok(true), next = setColorCoordinate(current, event)
      if (!allowed.ok) return allowed
      return next.ok ? update(current, { ...next.value, draft: null }) : reject(next)
    }
    case 'set-area': {
      const { x, y } = event
      if (!isUnit(x) || !isUnit(y)) return fail('transition-rejection', 'color-area-out-of-range', 'Color area coordinates must be from 0 through 1.')
      return update(current, { ...colorOf({ ...readModel(current, 'hsv'), saturation: x, value: y }, 'hsv', value.alpha), draft: null })
    }
    case 'set-hue': {
      const hue = event.value
      if (!Number.isFinite(hue) || hue < 0 || hue > 360) return fail('transition-rejection', 'color-hue-out-of-range', 'Hue must be from 0 through 360.')
      return update(current, { ...colorOf({ ...readModel(current, 'hsv'), hue }, 'hsv', value.alpha), draft: null })
    }
    case 'set-alpha': {
      const allowed = checkChannel('alpha', policies)
      if (!allowed.ok) return allowed
      if (!isUnit(event.value)) return fail('transition-rejection', 'color-alpha-out-of-range', 'Alpha must be from 0 through 1.')
      return setColor(current, ok(withChannel(value, 'alpha', Math.round(event.value * 255))), policies)
    }
    case 'focus-channel': {
      const allowed = checkChannel(event.channel, policies)
      return allowed.ok ? update(current, { channel: event.channel }) : allowed
    }
    case 'set-format':
      return isFormat(event.format)
        ? update(current, { format: event.format, ...(event.format === format ? {} : { draft: null }) })
        : fail('transition-rejection', 'color-format-invalid', 'Color format is unsupported.')
    default: return fail('transition-rejection', 'invalid-color-picker-event', 'Color picker event is not recognized.')
  }
}

export function createColorPickerController<Input>(
  options: ColorPickerControllerOptions,
  host: ControlHost<Input, ColorPickerEvent, never, never, ColorPickerState>,
): Result<ColorPickerController<Input>> {
  const { value: ownedValue, draft: ownedDraft, format: ownedFormat } = options
  const controlled = { value: ownedValue !== undefined, draft: ownedDraft !== undefined, format: ownedFormat !== undefined }
  /** A color that the owner has not answered. Its numbers come back with it. */
  let asked: ColorPickerState | null = null
  const created = createConfiguredController<
    ColorPickerConfiguration, ColorPickerSetup, ColorPickerState, ColorPickerEvent, never, Input, never, ColorPickerControlledValues
  >({
    name: 'color picker',
    prepare: ({ allowAlpha = false, channelStep, alphaStep, disabled, readOnly }) => {
      const policies = { allowAlpha, ...(channelStep === undefined ? {} : { channelStep }), ...(alphaStep === undefined ? {} : { alphaStep }) }
      const checked = checkPolicies(policies)
      return checked.ok ? ok({ policies, editable: disabled !== true && readOnly !== true }) : checked
    },
    create: ({ policies, editable }) => tryCreateColorPickerState({
      value: ownedValue ?? options.defaultValue,
      draft: !editable ? null : ownedDraft === undefined ? options.defaultDraft : ownedDraft,
      format: ownedFormat ?? options.defaultFormat,
    }, policies),
    values: {
      value: {
        controlled: controlled.value,
        read: (state) => state.value,
        same: (left, right) => {
          const before = readColor(left), after = readColor(right)
          return before.ok && after.ok && sameRGB(before.value, after.value) && before.value.alpha === after.value.alpha
        },
        notify: (next) => { options.onValueChange?.(next as ColorValue) },
        yields: true,
      },
      draft: { controlled: controlled.draft, read: (state) => state.draft, notify: (next) => { options.onDraftChange?.(next) }, yields: true },
      format: { controlled: controlled.format, read: (state) => state.format, notify: (next) => { options.onFormatChange?.(next) } },
    },
    intent: colorPickerIntent,
    // The key that gives up a text belongs to whatever is around the control while there is none.
    refine: (event, state) => event === 'cancel' && state.draft === null ? null : event,
    apply: ({ policies }, state, event) => applyColorPickerEvent(state, event, policies),
    reconcile: (_setup, previous, proposed) => {
      const withheld = controlled.value && !sameColor(previous.value, proposed.value), { value, source } = withheld ? previous : proposed
      if (withheld) asked = proposed
      else if (source !== previous.source) asked = null
      return ok(change(previous, {
        value, source, channel: proposed.channel,
        draft: controlled.draft ? previous.draft : proposed.draft,
        format: controlled.format ? previous.format : proposed.format,
      }))
    },
    synchronize: ({ policies, editable }, state, { value, draft = state.draft, format }) => {
      const read = value === undefined ? ok(state.value) : readColor(value)
      if (!read.ok) return read
      const answered = asked !== null && sameRGB(read.value, asked.value) ? asked : null
      // An owner may still answer later. Another color than the one before is an answer as well.
      if (answered !== null || !sameColor(read.value, state.value)) asked = null
      const next = reconcileColorPickerState(state, {
        value: read.value, draft: editable ? draft : null, format, ...(answered === null ? {} : { source: answered.source }),
      }, policies)
      return next.ok ? createMachineUpdate(next.value) : next
    },
  }, options, host)
  return created.ok ? ok(created.value.controller) : created
}

/** Another format shows the same color, so a read-only color picker allows it. A person can always give up a text. */
function colorPickerIntent(event: ColorPickerEvent): InteractionIntent {
  if (event === 'cancel') return 'configure'
  if (event === 'next-channel' || event === 'previous-channel') return 'navigate'
  const type = typeof event === 'object' ? event?.type : undefined
  return type === 'focus-channel' || type === 'set-format' ? 'navigate' : 'mutate'
}

/** The numbers of a color in a model. `wanted` gives an OKLCH chroma as it was set, also where sRGB cannot show it. */
function readModel({ value, source }: Required<EditedColor>, format: ColorModel, wanted = false): Components {
  if (format === 'rgb') return value
  if (source?.format === format) {
    const { format: _format, ...components } = source
    return format === 'oklch' && !wanted ? reduce(components) : components
  }
  // These two have the same hue, also for a gray, which its channels cannot tell.
  if (source?.format === 'hsl' && format === 'hsv') return hslToHsv({ ...source, alpha: 1 }) as Components
  if (source?.format === 'hsv' && format === 'hsl') return hsvToHsl({ ...source, alpha: 1 }) as Components
  return FROM_SRGB[format](rgba8ToSrgb(value))
}

function reduce(components: Components): Components {
  return unwrap(reduceOklchChroma({ ...components as OklchColor, alpha: 1 })) as Components
}

function colorOf(components: Components, format: SourceFormat, alpha: number): Required<EditedColor> {
  const source = Object.freeze({ format, ...Object.fromEntries(AXES[format].map(({ coordinate }) => [coordinate, components[coordinate]])) }) as ColorSource
  return { value: toColor(source, alpha), source }
}

function toColor(source: ColorSource, alpha: number): ColorValue {
  const { format, ...components } = source
  return withChannel(srgbToRgba8(TO_SRGB[format]({ ...components, alpha: 1 })), 'alpha', alpha)
}

function keepSource({ value, source }: Required<EditedColor>, next: ColorValue): Required<EditedColor> {
  return { value: next, source: sameRGB(value, next) ? source : null }
}

function setColor(state: ColorPickerState, read: Result<ColorValue>, policies: ColorPickerPolicies): Result<ColorPickerUpdate> {
  return read.ok ? update(state, { ...keepSource(state, limitAlpha(read.value, policies)), draft: null }) : reject(read)
}

function update(state: ColorPickerState, next: Partial<ColorPickerState>): Result<ColorPickerUpdate> {
  return createMachineUpdate<ColorPickerState, never>(change(state, next))
}

/** The state with other values, or the state itself when they are the same. */
function change(state: ColorPickerState, next: Partial<ColorPickerState>): ColorPickerState {
  const { value, source, draft, format, channel } = { ...state, ...next }
  const kept = sameColor(value, state.value), same = sameSource(source, state.source)
  return kept && same && state.source !== undefined && draft === state.draft && format === state.format && channel === state.channel
    ? state
    : Object.freeze({ value: kept ? state.value : value, source: same ? state.source ?? null : source, draft, format, channel })
}

function readColor(value: ColorValue | string): Result<ColorValue> {
  if (typeof value === 'string') return parseColorValue(value)
  return typeof value === 'object' && value !== null
    ? tryCreateColorValue(value.red, value.green, value.blue, value.alpha)
    : fail('construction', 'color-text-invalid', 'A color must be a text or its channels.')
}

/** Checks the channels, and that the numbers a color is said to be made from make this color. */
function checkColor({ value, source = null }: EditedColor): Result<Required<EditedColor>> {
  const read = readColor(value)
  if (!read.ok) return read
  if (source !== null) {
    const axes = Object.hasOwn(TO_SRGB, source.format) ? AXES[source.format] : null
    if (axes === null || !axes.every(({ coordinate, max, scale }) => isWithin((source as Components)[coordinate], max / scale))
      || !sameRGB(toColor(source, 255), read.value)) {
      return fail('construction', 'color-coordinate-invalid', 'The source of a color must be the coordinates that make this color.')
    }
  }
  return ok({ value: read.value, source })
}

function checkChannel(channel: ColorChannel, { allowAlpha }: ColorPickerPolicies): Result<true> {
  if (!CHANNELS.includes(channel)) return fail('transition-rejection', 'color-channel-invalid', 'Color channel is unsupported.')
  return channel === 'alpha' && allowAlpha !== true
    ? fail('transition-rejection', 'color-alpha-disabled', 'Alpha editing is disabled.')
    : ok(true)
}

function checkPolicies(policies: ColorPickerPolicies): Result<true> {
  for (const name of ['channelStep', 'alphaStep'] as const) {
    const value = policies[name]
    if (value !== undefined && (!Number.isInteger(value) || value <= 0 || value > 255)) {
      return fail('construction', 'color-step-invalid', 'Color channel steps must be positive integers no greater than 255.', { name, value })
    }
  }
  return ok(true)
}

const OPAQUE_BLACK = '#000000'

function limitAlpha(value: ColorValue, { allowAlpha }: ColorPickerPolicies): ColorValue {
  return allowAlpha === true ? value : withChannel(value, 'alpha', 255)
}

function withChannel(value: ColorValue, channel: ColorChannel, next: number): ColorValue {
  return value[channel] === next ? value : Object.freeze({ ...value, [channel]: next })
}

function sameRGB(left: ColorValue, right: ColorValue): boolean {
  return left.red === right.red && left.green === right.green && left.blue === right.blue
}

function sameColor(left: ColorValue, right: ColorValue): boolean { return sameRGB(left, right) && left.alpha === right.alpha }

function sameSource(left: ColorSource | null, right: ColorSource | null | undefined): boolean {
  if (left === null || right === null || right === undefined) return left === (right ?? null)
  return left === right || left.format === right.format
    && AXES[left.format].every(({ coordinate }) => (left as Components)[coordinate] === (right as Components)[coordinate])
}

function isFormat(value: unknown): value is ColorFormat { return value === 'hex' || (typeof value === 'string' && Object.hasOwn(AXES, value)) }
function isWithin(value: unknown, max: number): boolean { return typeof value === 'number' && value >= 0 && value <= max }
function isUnit(value: unknown): value is number { return isWithin(value, 1) }

/** A text beyond the ceiling stays a matter of resources. */
function reject({ error }: Result<unknown> & { readonly ok: false }): Result<never> {
  return { ok: false, error: error.class === 'construction' ? { ...error, class: 'transition-rejection' } : error }
}
