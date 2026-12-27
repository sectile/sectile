import { rgba8ToSrgb, srgbContrastRatio, type SrgbColor } from '@sectile/core/color'
import { parseColorText } from '@sectile/core/color-text'
import { styleTokens, type StyleTokenName } from './style-metadata'
import { styleColorPairs, styleLayers } from './style-roles'
import { themePalettes, type ThemeDefinition, type ThemePalettes } from './theme.runtime'

export interface ThemeContrast {
  readonly foreground: StyleTokenName
  readonly background: StyleTokenName
  /**
   * From 1 through 21. A translucent background, such as the one of a selected row, counts on the layer of the page where
   * the ratio is the lowest. Undefined for a color in a form that is not read here, such as `lab()`.
   */
  readonly ratio: number | undefined
  /** 4.5 for what is read, 3 for a line or a mark. */
  readonly required: 3 | 4.5
}

const marks = new Set<string>(['line', 'focus'])
export const contrastPairs = /* @__PURE__ */ (() => {
  const found = new Map<string, Pick<ThemeContrast, 'foreground' | 'background' | 'required'>>()
  for (const parts of Object.values(styleColorPairs)) {
    for (const [part, list] of Object.entries(parts) as [string, readonly (readonly [StyleTokenName, StyleTokenName])[]][]) {
      for (const [foreground, background] of list) {
        found.set(`${foreground} ${background}`, { foreground, background, required: marks.has(part) ? 3 : 4.5 })
      }
    }
  }
  return [...found.values()]
})()

/** Splits the arguments of a function at the commas that are not inside another one. */
function argumentsOf(text: string) {
  const list: string[] = []
  let depth = 0
  let start = 0
  for (let index = 0; index < text.length; index++) {
    const character = text[index]
    if (character === '(') depth++
    else if (character === ')') depth--
    else if (character === ',' && !depth) {
      list.push(text.slice(start, index).trim())
      start = index + 1
    }
  }
  return [...list, text.slice(start).trim()]
}

/** Mixes as `color-mix()` does: a color counts by its alpha, so ink mixed with `transparent` keeps its hue. */
function blend(first: SrgbColor, second: SrgbColor, share: number): SrgbColor {
  const [one, other] = [first.alpha * share, second.alpha * (1 - share)]
  const alpha = one + other
  const mix = (channel: 'red' | 'green' | 'blue') => alpha ? (first[channel] * one + second[channel] * other) / alpha : 0
  return { red: mix('red'), green: mix('green'), blue: mix('blue'), alpha }
}

/** What is seen of a color on an opaque ground. */
function over(color: SrgbColor, ground: SrgbColor): SrgbColor {
  const mix = (channel: 'red' | 'green' | 'blue') => color[channel] * color.alpha + ground[channel] * (1 - color.alpha)
  return { red: mix('red'), green: mix('green'), blue: mix('blue'), alpha: 1 }
}

let variables: Map<string, StyleTokenName> | undefined

/** Reads the colors of one palette as the stylesheet derives them. */
export function paletteColors(palettes: ThemePalettes, palette: keyof ThemePalettes) {
  const names = variables ??= new Map(Object.entries(styleTokens).map(([name, token]) => [token.variable, name as StyleTokenName]))
  const known = new Map<StyleTokenName, SrgbColor | undefined>()
  const read = (text: string): SrgbColor | undefined => {
    const [, name, inside] = /^(var|color-mix)\((.*)\)$/s.exec(text) ?? []
    if (!name || inside === undefined) {
      if (text === 'transparent') return { red: 0, green: 0, blue: 0, alpha: 0 }
      const color = parseColorText(text)
      return color.ok ? rgba8ToSrgb(color.value) : undefined
    }
    const list = argumentsOf(inside)
    if (name === 'var') {
      const token = names.get(list[0]!)
      return token ? color(token) : list[1] ? read(list.slice(1).join(', ')) : undefined
    }
    const [first, second] = list.slice(1).map((part) => {
      const share = /\s([\d.]+)%$/.exec(part)
      return { color: read(share ? part.slice(0, share.index).trim() : part), share: share ? Number(share[1]) / 100 : undefined }
    })
    if (list[0] !== 'in srgb' || !first?.color || !second?.color) return undefined
    const share = first.share ?? 1 - (second.share ?? 0.5)
    if (first.share !== undefined && second.share !== undefined) return undefined
    return blend(first.color, second.color, share)
  }
  const color = (name: StyleTokenName) => {
    if (known.has(name)) return known.get(name)
    // A value that refers to itself has no color, as in a browser.
    known.set(name, undefined)
    const token = styleTokens[name]
    const value = read((palettes[palette][name] ?? (palette === 'dark' && token.darkValue || token.defaultValue)).trim())
    known.set(name, value)
    return value
  }
  return color
}

/** The contrast of a color on a ground, the lowest one of the layers for a translucent ground. */
export function layeredContrast(color: ReturnType<typeof paletteColors>, foreground: StyleTokenName, background: StyleTokenName) {
  const [text, area] = [color(foreground), color(background)]
  if (!text || !area) return undefined
  const grounds = area.alpha === 1 ? [area] : styleLayers.map(name => color(name)).map(layer => layer?.alpha === 1 ? over(area, layer) : undefined)
  // What lies below a translucent layer is not known here.
  return grounds.every(ground => ground !== undefined)
    ? Math.min(...grounds.map(ground => srgbContrastRatio(over(text, ground), ground))) : undefined
}

/** Measures the contrast of the colors that the components of a theme draw on one another, in its light and its dark palette. */
export function measureThemeContrast(theme?: ThemeDefinition): Readonly<Record<'light' | 'dark', readonly ThemeContrast[]>> {
  const palettes = themePalettes(theme)
  const measure = (palette: 'light' | 'dark') => {
    const color = paletteColors(palettes, palette)
    return contrastPairs.map((pair): ThemeContrast => ({ ...pair, ratio: layeredContrast(color, pair.foreground, pair.background) }))
  }
  return { light: measure('light'), dark: measure('dark') }
}
