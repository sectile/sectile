import type { Result } from '../shared.js'
import { fail, ok } from '../internal/kernel/foundation.js'
import {
  deviceCmykToSrgb,
  hslToSrgb,
  hsvToSrgb,
  normalizeHue,
  oklchToSrgb,
  rgba8ToSrgb,
  srgbToDeviceCmyk,
  srgbToHsl,
  srgbToHsv,
  srgbToOklch,
  srgbToRgba8,
  tryCreateRgba8,
  type Rgba8,
  type SrgbColor,
} from '../structures/color.js'

export type ColorTextFormat = 'hex' | 'rgb' | 'hsl' | 'hsv' | 'cmyk' | 'oklch'
export const MAX_COLOR_TEXT_CODE_UNITS = 256

type ComponentReader = (token: string) => number | null

interface ColorFunction {
  readonly components: readonly ComponentReader[]
  /** Null for numbers that make no color. */
  readonly toSrgb: (components: readonly number[], alpha: number) => SrgbColor | null
  readonly message: string
}

const NUMBER = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/
const HUE = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(deg|grad|rad|turn)?$/i
const DEGREES: Readonly<Record<string, number>> = { deg: 1, grad: 0.9, rad: 180 / Math.PI, turn: 360 }

const RGB: ColorFunction = {
  components: [readRgbChannel, readRgbChannel, readRgbChannel],
  toSrgb: ([red, green, blue], alpha) => ({ red: red as number, green: green as number, blue: blue as number, alpha }),
  message: 'RGB requires three channels, as whole numbers or percentages, and an optional alpha channel.',
}
const HSL: ColorFunction = {
  components: [readHue, readLimitedPercentage, readLimitedPercentage],
  toSrgb: ([hue, saturation, lightness], alpha) =>
    hslToSrgb({ hue: hue as number, saturation: saturation as number, lightness: lightness as number, alpha }),
  message: 'HSL requires a hue, a saturation and a lightness as percentages, and an optional alpha channel.',
}
const HSV: ColorFunction = {
  components: [readHue, readPercentage, readPercentage],
  toSrgb: ([hue, saturation, value], alpha) =>
    hsvToSrgb({ hue: hue as number, saturation: saturation as number, value: value as number, alpha }),
  message: 'HSV requires a hue, a saturation and a value from 0% through 100%, and an optional alpha channel.',
}

/**
 * The CSS functions limit a component that is beyond its range, as CSS Color 4 does. An OKLCH color beyond sRGB is
 * limited channel by channel, as a browser limits it for a color input. hsv() and device-cmyk() have no such rule.
 */
const FUNCTIONS: ReadonlyMap<string, ColorFunction> = /* @__PURE__ */ new Map([
  ['rgb', RGB], ['rgba', RGB], ['hsl', HSL], ['hsla', HSL], ['hsv', HSV], ['hsva', HSV],
  ['device-cmyk', {
    components: [readPercentage, readPercentage, readPercentage, readPercentage],
    toSrgb: ([cyan, magenta, yellow, black], alpha) => deviceCmykToSrgb({
      cyan: cyan as number, magenta: magenta as number, yellow: yellow as number, black: black as number, alpha,
    }),
    message: 'CMYK requires cyan, magenta, yellow and black from 0% through 100%, and an optional alpha channel.',
  }],
  ['oklch', {
    components: [readLightness, readChroma, readHue],
    toSrgb: ([lightness, chroma, hue], alpha) => {
      const converted = oklchToSrgb({ lightness: lightness as number, chroma: chroma as number, hue: hue as number, alpha }, 'clip')
      return converted.ok ? converted.value : null
    },
    message: 'OKLCH requires a lightness, a chroma, a hue, and an optional alpha channel.',
  }],
])

export function parseColorText(text: string): Result<Rgba8> {
  if (typeof text !== 'string' || text.length > MAX_COLOR_TEXT_CODE_UNITS) return fail('resource-rejection', 'color-text-invalid', 'Color text exceeds the supported code-unit ceiling.', { length: typeof text === 'string' ? text.length : null, maxCodeUnits: MAX_COLOR_TEXT_CODE_UNITS })
  const source = text.trim()
  const hex = /^#([\da-f]{3}|[\da-f]{4}|[\da-f]{6}|[\da-f]{8})$/i.exec(source)?.[1]
  if (hex !== undefined) {
    const expanded = hex.length <= 4 ? [...hex].map((character) => character + character).join('') : hex
    return tryCreateRgba8(Number.parseInt(expanded.slice(0, 2), 16), Number.parseInt(expanded.slice(2, 4), 16), Number.parseInt(expanded.slice(4, 6), 16), expanded.length === 8 ? Number.parseInt(expanded.slice(6, 8), 16) : 255)
  }
  const [, name = '', body = ''] = /^([a-z-]+)\(([^()]*)\)$/i.exec(source) ?? []
  const found = FUNCTIONS.get(name.toLowerCase())
  if (found === undefined) return invalid(text, 'Color text must use hex, rgb(), hsl(), hsv(), device-cmyk(), or oklch().')
  const { components, toSrgb, message } = found, tokens = split(body, components.length)
  const read = tokens?.values.map((token, index) => (components[index] as ComponentReader)(token)) ?? [null]
  const alpha = tokens?.alpha === undefined ? 1 : readAlpha(tokens.alpha)
  const color = alpha === null || read.includes(null) ? null : toSrgb(read as readonly number[], alpha)
  return color === null ? invalid(text, message) : ok(srgbToRgba8(color))
}

/** The text of a color, which reads back as the same color in every format. */
export function formatColorText(value: Rgba8, format: ColorTextFormat = 'hex'): Result<string> {
  const checked = tryCreateRgba8(value.red, value.green, value.blue, value.alpha)
  if (!checked.ok) return checked
  const { red, green, blue } = value, srgb = rgba8ToSrgb(value), alpha = round(srgb.alpha, 3)
  if (format === 'hex') {
    return ok(`#${[red, green, blue, ...(value.alpha === 255 ? [] : [value.alpha])].map((channel) => channel.toString(16).padStart(2, '0')).join('')}`)
  }
  if (format === 'rgb') return ok(value.alpha === 255 ? `rgb(${red}, ${green}, ${blue})` : `rgba(${red}, ${green}, ${blue}, ${alpha})`)
  const suffix = value.alpha === 255 ? '' : ` / ${alpha}`
  if (format === 'cmyk') {
    const { cyan, magenta, yellow, black } = srgbToDeviceCmyk(srgb)
    return ok(`device-cmyk(${percent(cyan)} ${percent(magenta)} ${percent(yellow)} ${percent(black)}${suffix})`)
  }
  if (format === 'hsl') {
    const { hue, saturation, lightness } = srgbToHsl(srgb), body = `${round(hue, 1)}, ${percent(saturation)}, ${percent(lightness)}`
    return ok(value.alpha === 255 ? `hsl(${body})` : `hsla(${body}, ${alpha})`)
  }
  if (format === 'hsv') {
    const { hue, saturation, value: brightness } = srgbToHsv(srgb)
    return ok(`hsv(${round(hue, 1)} ${percent(saturation)} ${percent(brightness)}${suffix})`)
  }
  if (format === 'oklch') {
    const { lightness, chroma, hue } = srgbToOklch(srgb)
    return ok(`oklch(${percent(lightness, 2)} ${round(chroma, 5)} ${round(hue, 2)}${suffix})`)
  }
  return fail('construction', 'color-format-invalid', 'Color format is unsupported.')
}

/** Splits components that are divided by white space or by commas. With commas the alpha channel may be one more. */
function split(body: string, count: number): { readonly values: readonly string[]; readonly alpha: string | undefined } | null {
  const [colors = '', after, ...rest] = body.split('/')
  const values = colors.includes(',') ? colors.split(',').map((value) => value.trim()) : colors.split(/\s+/).filter(Boolean)
  const alpha = after === undefined && colors.includes(',') && values.length === count + 1 ? values.pop() : after?.trim()
  return rest.length > 0 || values.length !== count || values.includes('') || alpha === '' ? null : { values, alpha }
}

function readNumber(token: string): number | null {
  const value = NUMBER.test(token) ? Number(token) : Number.NaN
  return Number.isFinite(value) ? value : null
}

/** A percentage as a part of 1. */
function readAnyPercentage(token: string): number | null {
  const value = token.endsWith('%') ? readNumber(token.slice(0, -1)) : null
  return value === null ? null : value / 100
}

function readPercentage(token: string): number | null {
  const value = readAnyPercentage(token)
  return value === null || value < 0 || value > 1 ? null : value
}

function readLimitedPercentage(token: string): number | null { return limit(readAnyPercentage(token)) }

function readLightness(token: string): number | null { return limit(readAnyPercentage(token) ?? readNumber(token)) }

function readChroma(token: string): number | null {
  const value = readNumber(token)
  return value === null ? null : Math.max(0, value)
}

/** The alpha channel in the step that a color can hold. */
function readAlpha(token: string): number | null {
  const value = limit(readAnyPercentage(token) ?? readNumber(token))
  return value === null ? null : Math.round(value * 255) / 255
}

function readRgbChannel(token: string): number | null {
  const part = limit(readAnyPercentage(token)), value = readNumber(token)
  if (part !== null) return Math.round(part * 255) / 255
  return value !== null && Number.isInteger(value) ? limit(value / 255) : null
}

function readHue(token: string): number | null {
  const [, number = '', unit = 'deg'] = HUE.exec(token) ?? [], hue = Number(number) * (DEGREES[unit.toLowerCase()] as number)
  return number === '' || !Number.isFinite(hue) ? null : normalizeHue(hue)
}

function limit(value: number | null): number | null { return value === null ? null : Math.min(1, Math.max(0, value)) }
function invalid(text: string, message: string): Result<Rgba8> { return fail('construction', 'color-text-invalid', message, { text }) }
function round(value: number, precision: number): number { return Number(value.toFixed(precision)) }
function percent(value: number, precision = 1): string { return `${round(value * 100, precision)}%` }
