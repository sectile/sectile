import {
  createOklchColor,
  linearSrgbToOklab,
  oklchToSrgb,
  rgba8ToSrgb,
  srgbContrastRatio,
  srgbToLinearSrgb,
  srgbToOklch,
  srgbToRgba8,
  type OklchColor,
  type SrgbColor,
} from '@sectile/core/color'
import { formatColorText, parseColorText } from '@sectile/core/color-text'
import { styleTokens, type StyleTokenName } from './style-metadata'
import { contrastPairs, paletteColors } from './theme-contrast'
import { defineTheme, type ThemeDefinition, type ThemeOverrides, type ThemePalettes } from './theme.runtime'

/**
 * Why a palette fills with another color than the main one. `limit`: it is darker than the text of the light palette or
 * lighter than the one of the dark palette. `neutral`: a gray that would sink into the surface turns into the color of
 * the text. `surface`: it moved until it stands out from the surface. `label`: it darkened until a light label is read on it.
 */
export type ThemeColorChange = 'limit' | 'neutral' | 'surface' | 'label'
export type ThemeStatusRole = 'success' | 'warning' | 'danger'

export interface GeneratedTheme {
  readonly theme: Readonly<ThemeDefinition>
  readonly changes: Readonly<Record<'light' | 'dark', readonly ThemeColorChange[]>>
  /** The status roles whose colors a reader can take for the main color. */
  readonly similar: readonly ThemeStatusRole[]
}

type Palette = 'light' | 'dark'
type Values = { [Name in StyleTokenName]?: string }

const TEXT = 4.5
const MARK = 3
/** Up to this change of the OKLCH lightness a color still looks like the main color. */
const SAME = 0.1
/** How far hover and press move the lightness of the fill. */
const STATES = [0.045, 0.085] as const
/** The distance in Oklab below which an area is hardly seen on the surface. */
const SEEN = 0.12
/** The distance in Oklab, at a similar hue, below which two colors are taken for one another. */
const ALIKE = 0.13
const ALIKE_HUE = 20
const statusRoles = ['success', 'warning', 'danger'] as const

function read(text: string): SrgbColor {
  const color = parseColorText(text)
  if (!color.ok) throw new TypeError(`Theme color is not readable: ${text}`)
  return { ...rgba8ToSrgb(color.value), alpha: 1 }
}

function write(color: SrgbColor): string {
  const text = formatColorText(srgbToRgba8(color), 'hex')
  if (!text.ok) throw new TypeError(text.error.message)
  return text.value
}

/** The color of a hue at a lightness, with the chroma that sRGB can show there. */
function shade(lightness: number, chroma: number, hue: number): string {
  const color = oklchToSrgb(createOklchColor(Math.min(1, Math.max(0, lightness)), chroma, hue), 'reduce-chroma')
  if (!color.ok) throw new TypeError(color.error.message)
  return write(color.value)
}

const oklch = (text: string) => srgbToOklch(read(text))
const contrast = (first: string, second: string | SrgbColor) => srgbContrastRatio(read(first), typeof second === 'string' ? read(second) : second)

function distance(first: string, second: string) {
  const [one, other] = [first, second].map(text => linearSrgbToOklab(srgbToLinearSrgb(read(text)))) as [ReturnType<typeof linearSrgbToOklab>, ReturnType<typeof linearSrgbToOklab>]
  return Math.hypot(one.lightness - other.lightness, one.a - other.a, one.b - other.b)
}

/** The nearest color of the same hue, darker or lighter, that `fits`. */
function solve(from: string, direction: 'darker' | 'lighter', fits: (color: string) => boolean): string | undefined {
  if (fits(from)) return from
  const { lightness, chroma, hue } = oklch(from)
  let near = lightness
  let far = direction === 'lighter' ? 1 : 0
  if (!fits(shade(far, chroma, hue))) return undefined
  // Twelve halvings are finer than one step of an 8-bit channel.
  for (let step = 0; step < 12; step++) {
    const middle = (near + far) / 2
    if (fits(shade(middle, chroma, hue))) far = middle
    else near = middle
  }
  return shade(far, chroma, hue)
}

function createPalette(main: string, { lightness, chroma, hue }: OklchColor, palette: Palette) {
  const light = palette === 'light'
  const away = light ? 'darker' : 'lighter'
  const changes: ThemeColorChange[] = []
  // A gray has no hue of its own, so its surfaces take the cool one of the default theme.
  const tint = Math.min(1, chroma / 0.1)
  const tone = chroma < 0.02 ? 250 : hue
  const surface = light ? shade(0.985, 0.004 * tint, tone) : shade(0.219, 0.007 * tint, tone)
  const text = light ? shade(0.215, 0.012 * tint, tone) : shade(0.959, 0.008 * tint, tone)
  const labels = { light: shade(0.985, 0.004 * tint, tone), dark: shade(0.2, 0.02 * tint, tone) }

  let fill = main
  const limit = oklch(text).lightness
  if (light ? lightness < limit : lightness > limit) {
    fill = shade(limit, chroma, hue)
    if (fill !== main) changes.push('limit')
  }
  const gray = chroma < 0.02 || lightness < 0.3 && chroma < 0.06
  if (gray && contrast(fill, surface) < MARK) {
    fill = text
    changes.push('neutral')
  } else {
    // A bright area on a light surface is seen by its hue and by the line around it. A dark one on a dark surface sinks.
    const seen = (color: string) => light ? distance(color, surface) >= SEEN : contrast(color, surface) >= MARK
    const moved = solve(fill, away, seen) ?? text
    if (moved !== fill) {
      fill = moved
      changes.push('surface')
    }
  }

  let on = labels.dark
  if (contrast(labels.light, fill) >= TEXT) on = labels.light
  else {
    const deeper = solve(fill, 'darker', color => contrast(labels.light, color) >= TEXT)
    if (deeper && oklch(fill).lightness - oklch(deeper).lightness <= SAME && (light || contrast(deeper, surface) >= MARK)) {
      fill = deeper
      on = labels.light
      changes.push('label')
    }
  }

  // The pointer moves the fill toward the text of the palette, or the other way where the label would lose its contrast.
  // Hover and press go the same way. Away from the label the contrast only grows.
  const base = oklch(fill)
  const statesOf = (direction: number) => STATES.map(amount => shade(base.lightness + direction * amount, base.chroma, base.hue))
  const states = [light ? -1 : 1, light ? 1 : -1].map(statesOf).find(colors => colors.every((color, index) => {
    const reached = oklch(color).lightness
    return reached >= 0.2 && reached <= 0.975 && distance(color, fill) > STATES[index]! * 0.6 && contrast(on, color) >= TEXT
  })) ?? statesOf(on === labels.light ? -1 : 1)

  const values: Values = {
    'color-surface': surface, 'color-text': text, 'color-accent': fill, 'color-on-accent': on,
    'color-accent-hover': states[0]!, 'color-accent-active': states[1]!,
  }
  const colors = () => paletteColors({ light: values, dark: values } as ThemePalettes, palette)
  /** States a derived token only where the derived value has too little contrast on something that it is drawn on. */
  const ensure = (name: StyleTokenName) => {
    const color = colors()
    const grounds = contrastPairs.filter(pair => pair.foreground === name)
      .map(({ background, required }) => ({ ground: color(background)!, required }))
    const own = color(name)!
    if (grounds.every(({ ground, required }) => srgbContrastRatio(own, ground) >= required)) return
    values[name] = solve(write(own), away, candidate => grounds.every(({ ground, required }) => contrast(candidate, ground) >= required)) ?? text
  }
  ensure('color-accent-ink')
  ensure('color-accent-ink-hover')
  ensure('color-focus')
  // An edge keeps the main color where it is seen, also when a text in it could not be read.
  if (values['color-accent-ink'] && contrast(fill, surface) >= MARK) values['color-accent-line'] = fill
  return { values, changes, fill, statuses: statusRoles.map(role => ({ role, color: write(colors()(`color-${role}`)!) })) }
}

/** Writes tokens as the nested groups that `defineTheme` takes. */
function nest(values: Values): ThemeOverrides {
  type Group = { [key: string]: string | Group }
  const root: Group = {}
  for (const [name, value] of Object.entries(values) as [StyleTokenName, string][]) {
    const path = styleTokens[name].path!.split('.')
    let group = root
    for (const key of path.slice(0, -1)) {
      const known = group[key]
      const next: Group = typeof known === 'object' ? known : known === undefined ? {} : { base: known }
      group[key] = next
      group = next
    }
    const last = path.at(-1)!
    const known = group[last]
    if (typeof known === 'object') known['base'] = value
    else group[last] = value
  }
  return root as ThemeOverrides
}

/**
 * Derives a theme for both palettes from one main color, given as `#rrggbb`, `rgb()`, `hsl()` or `oklch()`. The main color
 * stays the fill where it can. Each other color is the nearest one that is read, or seen, on what it is drawn on:
 * `measureThemeContrast(theme)` gives at least 4.5:1 for a text and 3:1 for a mark. Status and chart colors keep their defaults.
 */
export function createTheme(color: string): GeneratedTheme {
  const main = write(read(color))
  const own = oklch(main)
  const light = createPalette(main, own, 'light')
  const dark = createPalette(main, own, 'dark')
  const alike = [light, dark].flatMap(({ fill, statuses }) => statuses.filter((status) => {
    const [one, other] = [oklch(fill), oklch(status.color)]
    const turn = Math.abs(one.hue - other.hue)
    return one.chroma >= 0.04 && distance(fill, status.color) < ALIKE && Math.min(turn, 360 - turn) < ALIKE_HUE
  }).map(status => status.role))
  return {
    theme: defineTheme({ tokens: nest(light.values), darkTokens: nest(dark.values) }),
    changes: { light: light.changes, dark: dark.changes },
    similar: statusRoles.filter(role => alike.includes(role)),
  }
}
