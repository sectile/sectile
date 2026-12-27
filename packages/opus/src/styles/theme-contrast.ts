import { rgba8ToSrgb, srgbContrastRatio, type SrgbColor } from '@sectile/core/color'
import { parseColorText } from '@sectile/core/color-text'
import { styleTokens, type StyleTokenName } from './style-metadata'
import { styleColorPairs } from './style-roles'
import { themePalettes, type ThemeDefinition, type ThemePalettes } from './theme.runtime'

export interface ThemeContrast {
  readonly foreground: StyleTokenName
  readonly background: StyleTokenName
  /** From 1 through 21. Undefined for a color in a form that is not read here, such as `lab()`. */
  readonly ratio: number | undefined
  /** 4.5 for what is read, 3 for a line or a mark. */
  readonly required: 3 | 4.5
}

const marks = new Set<string>(['line', 'focus'])
export const contrastPairs = /* @__PURE__ */ (() => {
  const found = new Map<string, Pick<ThemeContrast, 'foreground' | 'background' | 'required'>>()
  for (const parts of Object.values(styleColorPairs)) {
    for (const [part, list] of Object.entries(parts)) {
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

let variables: Map<string, StyleTokenName> | undefined

/** Reads the colors of one palette as the stylesheet derives them. */
export function paletteColors(palettes: ThemePalettes, palette: keyof ThemePalettes) {
  const names = variables ??= new Map(Object.entries(styleTokens).map(([name, token]) => [token.variable, name as StyleTokenName]))
  const known = new Map<StyleTokenName, SrgbColor | undefined>()
  const read = (text: string): SrgbColor | undefined => {
    const [, name, inside] = /^(var|color-mix)\((.*)\)$/s.exec(text) ?? []
    if (!name || inside === undefined) {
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
    const mix = (channel: keyof SrgbColor) => first.color![channel] * share + second.color![channel] * (1 - share)
    return { red: mix('red'), green: mix('green'), blue: mix('blue'), alpha: mix('alpha') }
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

/** Measures the contrast of the colors that the components of a theme draw on one another, in its light and its dark palette. */
export function measureThemeContrast(theme?: ThemeDefinition): Readonly<Record<'light' | 'dark', readonly ThemeContrast[]>> {
  const palettes = themePalettes(theme)
  const measure = (palette: 'light' | 'dark') => {
    const color = paletteColors(palettes, palette)
    return contrastPairs.map((pair): ThemeContrast => {
      const [foreground, background] = [color(pair.foreground), color(pair.background)]
      // What is behind a translucent color is not known here.
      const opaque = foreground?.alpha === 1 && background?.alpha === 1
      return { ...pair, ratio: opaque ? srgbContrastRatio(foreground, background) : undefined }
    })
  }
  return { light: measure('light'), dark: measure('dark') }
}
