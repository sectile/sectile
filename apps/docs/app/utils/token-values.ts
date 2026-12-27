import { tokenInfos } from '~/data/docs-tokens'

let canvas: CanvasRenderingContext2D | null | undefined

const hex = (channel: number) => channel.toString(16).padStart(2, '0')

// A color token can hold `color-mix(...)`, which the browser resolves to `color(srgb ...)`. Painting it
// on one pixel gives the sRGB bytes, written as hex (with an alpha byte when it is translucent).
function toHex(color: string) {
  canvas ??= document.createElement('canvas').getContext('2d', { willReadFrequently: true })
  if (!canvas) return color
  canvas.clearRect(0, 0, 1, 1)
  canvas.fillStyle = color
  canvas.fillRect(0, 0, 1, 1)
  const [r = 0, g = 0, b = 0, a = 255] = canvas.getImageData(0, 0, 1, 1).data
  return `#${hex(r)}${hex(g)}${hex(b)}${a < 255 ? hex(a) : ''}`
}

type Rgba = readonly [red: number, green: number, blue: number, alpha: number]

function parseColor(value: string, lookup: (variable: string) => string | undefined): Rgba | undefined {
  const reference = /^var\((--[\w-]+)\)$/.exec(value)
  if (reference) {
    const next = lookup(reference[1]!)
    return next === undefined ? undefined : parseColor(next, lookup)
  }
  if (value === 'transparent') return [0, 0, 0, 0]
  const short = /^#([\da-f])([\da-f])([\da-f])$/i.exec(value)
  const long = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i.exec(value)
  const channels = short ? short.slice(1).map(digit => digit + digit) : long?.slice(1)
  if (channels) return [...channels.map(channel => Number.parseInt(channel, 16)), 1] as unknown as Rgba
  const functional = /^rgb\((\d+) (\d+) (\d+) \/ (\d+)%\)$/.exec(value)
  if (functional) return [Number(functional[1]), Number(functional[2]), Number(functional[3]), Number(functional[4]) / 100]
  const mixed = /^color-mix\(in srgb, (var\(--[\w-]+\)) (\d+)%, (var\(--[\w-]+\)|#[\da-f]{6}|transparent)\)$/i.exec(value)
  if (!mixed) return undefined
  const first = parseColor(mixed[1]!, lookup)
  const second = parseColor(mixed[3]!, lookup)
  if (!first || !second) return undefined
  const share = Number(mixed[2]) / 100
  const alpha = first[3] * share + second[3] * (1 - share)
  if (!alpha) return [0, 0, 0, 0]
  const blend = (index: 0 | 1 | 2) => (first[index] * first[3] * share + second[index] * second[3] * (1 - share)) / alpha
  return [blend(0), blend(1), blend(2), alpha]
}

/**
 * The default value of every token in one color scheme, computed without a browser so a prerendered page already
 * shows it. `readTokenValues` replaces these with the values that apply in the page.
 */
export function defaultTokenValues(scheme: 'light' | 'dark'): Record<string, string> {
  const sources = new Map(tokenInfos.map(info => [info.variable, (scheme === 'dark' && info.darkValue) || info.defaultValue]))
  const values: Record<string, string> = {}
  for (const { variable, kind } of tokenInfos) {
    const source = sources.get(variable)!
    const color = kind === 'color' ? parseColor(source, name => sources.get(name)) : undefined
    if (!color) {
      values[variable] = source
      continue
    }
    const [r, g, b, a] = color
    values[variable] = `#${hex(Math.round(r))}${hex(Math.round(g))}${hex(Math.round(b))}${a < 1 ? hex(Math.round(a * 255)) : ''}`
  }
  return values
}

/** The value of every token inside `scope`, with colors resolved. */
export function readTokenValues(scope: HTMLElement): Record<string, string> {
  const style = getComputedStyle(scope)
  const probe = document.createElement('span')
  probe.hidden = true
  scope.append(probe)
  const values: Record<string, string> = {}
  for (const { variable, kind } of tokenInfos) {
    if (kind === 'color') {
      probe.style.color = `var(${variable})`
      values[variable] = toHex(getComputedStyle(probe).color)
    }
    else {
      values[variable] = style.getPropertyValue(variable).trim()
    }
  }
  probe.remove()
  return values
}
