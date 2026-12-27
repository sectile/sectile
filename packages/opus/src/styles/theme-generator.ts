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
import { styleLayers } from './style-roles'
import { contrastPairs, layeredContrast, paletteColors } from './theme-contrast'
import { defineTheme, initialValue, statedPalettes, type ThemeDefinition, type ThemeOverrides } from './theme.runtime'

/**
 * Why a palette fills with another color than the main one. `limit`: it is darker than the text of the light palette or
 * lighter than the one of the dark palette. `neutral`: a gray that would sink into the surface turns into the color of
 * the text. `surface`: it moved until it stands out from the surface. `label`: it moved until a label, or the one that the
 * application wrote, is read on it.
 */
export type ThemeColorChange = 'limit' | 'neutral' | 'surface' | 'label'
export type ThemeStatusRole = 'success' | 'warning' | 'danger'

export interface ThemeExplanation {
  /** Empty for a palette that fills with the main color as it is. */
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
const contrast = (first: string, second: string) => srgbContrastRatio(read(first), read(second))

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

/** Derives the values of one palette. Those in `written` stay, and the others are solved against them. */
function createPalette(main: string, { lightness, chroma, hue }: OklchColor, palette: Palette, written: Values) {
  const colorsOf = (values: Values) => paletteColors({ light: values, dark: values }, palette)
  // A variable of the page has no value here, nor has a translucent color where the default covers what is below. They are
  // kept, and what is derived does not count with them.
  const known: Values = {}
  const color = colorsOf({ 'color-accent': main, ...written })
  const usual = colorsOf({})
  for (const name of Object.keys(written) as StyleTokenName[]) {
    const alpha = color(name)?.alpha
    if (alpha === 1 || alpha !== undefined && usual(name)!.alpha < 1) known[name] = written[name]!
  }
  const own = (name: StyleTokenName) => known[name] === undefined ? undefined : write(color(name)!)

  // A gray has no hue of its own, so its surfaces take the cool one of the default theme.
  const tint = Math.min(1, chroma / 0.1)
  const tone = chroma < 0.02 ? 250 : hue
  const labels = { light: shade(0.985, 0.004 * tint, tone), dark: shade(0.2, 0.02 * tint, tone) }
  const isBright = (ground: string) => contrast(labels.dark, ground) > contrast(labels.light, ground)
  // A palette with a dark surface is a dark one, whatever its name.
  const [ownSurface, ownText] = [own('color-surface'), own('color-text')]
  const light = ownSurface ? isBright(ownSurface) : ownText ? !isBright(ownText) : palette === 'light'
  const away = light ? 'darker' : 'lighter'
  const surface = ownSurface ?? (light ? shade(0.985, 0.004 * tint, tone) : shade(0.219, 0.007 * tint, tone))
  const ink = light ? shade(0.215, 0.012 * tint, tone) : shade(0.959, 0.008 * tint, tone)
  const text = ownText ?? ink
  // On a surface of the other kind the defaults of the other palette are read, the status colors among them.
  const kind = light ? 'light' : 'dark'
  const defaults: Values = {}
  if (kind !== palette) for (const name of Object.keys(styleTokens) as StyleTokenName[]) {
    if (styleTokens[name].path && styleTokens[name].darkValue) defaults[name] = initialValue(name, kind)
  }
  const ground = colorsOf({ ...defaults, 'color-surface': surface, 'color-text': text, ...known })
  const layers = styleLayers.map(name => write(ground(name)!))

  const changes: ThemeColorChange[] = []
  const ownFill = own('color-accent')
  let fill = ownFill ?? main
  // A bright area on a light layer is seen by its hue and by the line around it. A dark one on a dark layer sinks.
  const seen = (area: string) => layers.every(layer => light ? distance(area, layer) >= SEEN : contrast(area, layer) >= MARK)
  const marked = (area: string) => layers.every(layer => contrast(area, layer) >= MARK)
  if (!ownFill) {
    const limit = oklch(ink).lightness
    if (light ? lightness < limit : lightness > limit) {
      fill = shade(limit, chroma, hue)
      if (fill !== main) changes.push('limit')
    }
    const gray = chroma < 0.02 || lightness < 0.3 && chroma < 0.06
    if (gray && !marked(fill)) {
      fill = text
      changes.push('neutral')
    } else {
      const moved = solve(fill, away, seen) ?? text
      if (moved !== fill) {
        fill = moved
        changes.push('surface')
      }
    }
  }

  const ownLabel = own('color-on-accent')
  const label = ownLabel ?? labels.light
  const under = (name: string) => solve(fill, isBright(name) ? 'darker' : 'lighter', area => contrast(name, area) >= TEXT)
  let on = ownLabel ?? labels.dark
  if (contrast(label, fill) >= TEXT) on = label
  else if (!ownFill) {
    let moved = under(label)
    // Without a written label a dark one can take the place of the light one, so the color moves only a little.
    if (moved && (ownLabel || Math.abs(oklch(fill).lightness - oklch(moved).lightness) <= SAME && seen(moved))) on = label
    // A color that just stands out from the layers can lie between the two labels, where neither is read.
    else moved = under(on)
    if (moved && moved !== fill) {
      fill = moved
      changes.push('label')
    }
  }

  /**
   * The pointer moves a fill toward the text of the palette, or the other way where the label would lose its contrast. Hover
   * and press go the same way. Away from the label the contrast only grows.
   */
  const statesOf = (area: string, name: string) => {
    const base = oklch(area)
    const toward = (direction: number) => STATES.map(amount => shade(base.lightness + direction * amount, base.chroma, base.hue)) as [string, string]
    return [light ? -1 : 1, light ? 1 : -1].map(toward).find(states => states.every((state, index) => {
      const reached = oklch(state).lightness
      return reached >= 0.2 && reached <= 0.975 && distance(state, area) > STATES[index]! * 0.6 && contrast(name, state) >= TEXT
    })) ?? toward(isBright(name) ? -1 : 1)
  }

  const [hover, active] = statesOf(fill, on)
  const values: Values = {
    ...defaults, 'color-surface': surface, 'color-text': text, 'color-accent': fill, 'color-on-accent': on,
    'color-accent-hover': hover, 'color-accent-active': active, ...known,
  }
  const set = (name: StyleTokenName, value: string) => { if (!(name in written)) values[name] = value }
  const hex = (name: StyleTokenName) => write(colorsOf(values)(name)!)

  /** The least contrast of a color with what it is drawn on, as a share of the required one. A ground can itself follow the color. */
  const share = (name: StyleTokenName, candidate?: string) => {
    const colors = colorsOf(candidate ? { ...values, [name]: candidate } : values)
    return Math.min(...contrastPairs.filter(pair => pair.foreground === name)
      .map(({ background, required }) => layeredContrast(colors, name, background)! / required))
  }
  const best = (name: StyleTokenName, candidates: readonly string[]) => candidates.reduce((one, other) => share(name, other) > share(name, one) ? other : one)
  const ends = [labels.light, labels.dark]

  for (const role of ['accent', ...statusRoles] as const) {
    const name = `color-on-${role}` as const
    if (share(name) >= 1) continue
    set(name, best(name, ends))
    if (share(name) >= 1) continue
    // Neither label is read on the fill and on its states, so the states move away from the one that is read on the fill.
    const area = hex(`color-${role}`)
    set(name, isBright(area) ? labels.dark : labels.light)
    statesOf(area, hex(name)).forEach((state, index) => set(`color-${role}-${index ? 'active' : 'hover'}`, state))
  }

  /** States a derived color only where it has too little contrast. */
  const ensure = (name: StyleTokenName) => {
    if (name in written || share(name) >= 1) return
    const from = hex(name)
    const fits = (candidate: string) => share(name, candidate) >= 1
    // Written colors can contradict each other, so that none fits. Then the best one counts.
    values[name] = solve(from, away, fits) ?? solve(from, light ? 'lighter' : 'darker', fits) ?? best(name, [from, ...ends])
  }
  const foregrounds = new Set(contrastPairs.map(pair => pair.foreground).filter(name => name !== 'color-accent-line' && !name.startsWith('color-on-')))
  foregrounds.forEach(ensure)
  // An edge keeps the main color where it is seen, also when a text in it could not be read.
  if (values['color-accent-ink'] && marked(fill)) set('color-accent-line', fill)
  ensure('color-accent-line')
  const colors = colorsOf(values)
  return { values: { ...values, ...written }, changes, fill, statuses: statusRoles.map(role => ({ role, color: write(colors(`color-${role}`)!) })) }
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

function createPalettes(color: string, definition: ThemeDefinition) {
  const main = write(read(color))
  const own = oklch(main)
  const written = statedPalettes(defineTheme(definition))
  return { light: createPalette(main, own, 'light', written.light), dark: createPalette(main, own, 'dark', written.dark) }
}

/**
 * Derives a theme for both palettes from one main color, given as `#rrggbb`, `rgb()`, `hsl()` or `oklch()`. The main color
 * stays the fill where it can. Each other color is the nearest one that is read, or seen, on what it is drawn on:
 * `measureThemeContrast(theme)` gives at least 4.5:1 for a text and 3:1 for a mark. Status and chart colors keep their defaults.
 *
 * `definition` holds the other values of the theme, as for `defineTheme`. They are kept as they are, and the colors that are
 * derived are read on them: a cream surface changes the text on it, and another danger color its label.
 */
export function createTheme(color: string, definition: ThemeDefinition = {}): Readonly<ThemeDefinition> {
  const { light, dark } = createPalettes(color, definition)
  const tokens = nest(light.values)
  // `tokens` count in the dark palette too, which goes back to its own value where only the light one needed another.
  const inherited = statedPalettes({ tokens, darkTokens: nest(dark.values) }).dark
  for (const name of Object.keys(inherited) as StyleTokenName[]) dark.values[name] ??= initialValue(name, 'dark')
  return defineTheme({ ...definition, tokens, darkTokens: nest(dark.values) })
}

/**
 * Tells what `createTheme` does with a main color, for a page where someone chooses one: why the fill of a palette is another
 * color, and which status colors look like it. Takes the same arguments.
 */
export function explainTheme(color: string, definition: ThemeDefinition = {}): ThemeExplanation {
  const { light, dark } = createPalettes(color, definition)
  const alike = [light, dark].flatMap(({ fill, statuses }) => statuses.filter((status) => {
    const [one, other] = [oklch(fill), oklch(status.color)]
    const turn = Math.abs(one.hue - other.hue)
    return one.chroma >= 0.04 && distance(fill, status.color) < ALIKE && Math.min(turn, 360 - turn) < ALIKE_HUE
  }).map(status => status.role))
  return {
    changes: { light: light.changes, dark: dark.changes },
    similar: statusRoles.filter(role => alike.includes(role)),
  }
}
