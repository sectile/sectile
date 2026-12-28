import { computed, inject, type CSSProperties, type InjectionKey, type Ref } from 'vue'
import { styleTokens, type StyleToken, type StyleTokenName, type ThemePathKinds } from './style-metadata'

type Color = StyleToken<'color'> | `#${string}` | `rgb(${string})` | `rgba(${string})` | `hsl(${string})`
  | `hsla(${string})` | `oklab(${string})` | `oklch(${string})` | `color(${string})`
  | `color-mix(${string})` | `light-dark(${string})` | `var(--${string})` | 'transparent' | 'currentColor'
type Length = StyleToken<'length'> | '0' | `${number}${'px' | 'rem' | 'em' | '%' | 'vw' | 'vh'}`
  | `calc(${string})` | `min(${string})` | `max(${string})` | `clamp(${string})` | `var(--${string})`
type Time = StyleToken<'time'> | `${number}${'ms' | 's'}` | `calc(${string})` | `var(--${string})`
type Easing = StyleToken<'easing'> | 'linear' | 'ease' | 'ease-in' | 'ease-out' | 'ease-in-out'
  | `cubic-bezier(${string})` | `linear(${string})` | `steps(${string})` | `var(--${string})`
/** One entry for each kind of a token with a theme path; a kind without one does not compile. */
type ThemeValues = { color: Color; length: Length; font: string; number: `${number}`; shadow: string; time: Time; easing: Easing }

type ThemePath = keyof ThemePathKinds & string
type Value<Path extends ThemePath> = ThemeValues[ThemePathKinds[Path]]
type TopKey = ThemePath extends infer Path ? Path extends `${infer Head}.${string}` ? Head : Path : never
type ChildKey<Prefix extends string> = ThemePath extends infer Path
  ? Path extends `${Prefix}.${infer Rest}` ? Rest extends `${infer Head}.${string}` ? Head : Rest : never
  : never
type Branch<Prefix extends string> = { readonly [Key in ChildKey<Prefix>]?: Node<`${Prefix}.${Key}`> }
type Node<Path extends string> = Path extends ThemePath
  ? [ChildKey<Path>] extends [never] ? Value<Path> : Value<Path> | (Branch<Path> & { readonly base?: Value<Path> })
  : Branch<Path>

/**
 * Theme values grouped by what they style: `color`, `fontSize`, `radius`, `space` and so on. A color role
 * given as a string sets its base; given as an object it sets `base` and any of its steps, such as
 * `{ accent: { base: '#6748a2', hover: '#573a8e' } }`. A step left out derives from the base.
 */
export type ThemeOverrides = { readonly [Key in TopKey]?: Node<Key> }

/** `light` and `dark` pin the palette; `system` follows the operating system, which is also the default. */
export type ColorScheme = 'light' | 'dark' | 'system'

/**
 * How much room a screen gives its content. `comfortable` is the default. `compact` suits an editor or a tool with much on
 * the screen: it takes room from controls and spaces and keeps the size of the text. `spacious` suits a storefront.
 */
export type Density = 'compact' | 'comfortable' | 'spacious'

export interface ThemeDefinition {
  readonly colorScheme?: ColorScheme | undefined
  /**
   * The heights, spaces, corners and text sizes of the theme. A nested `ThemeProvider` can state another one for its
   * region. What `tokens` states counts before the density.
   */
  readonly density?: Density | undefined
  /** Values for both palettes. */
  readonly tokens?: ThemeOverrides | undefined
  /** Values that replace those of `tokens` where the palette is dark. A role color set here derives its own steps. */
  readonly darkTokens?: ThemeOverrides | undefined
}

// Built on first use, so a module that only reads the theme scope does not pull the token table into its bundle.
let pathNames: Map<string, StyleTokenName> | undefined
function tokenForPath(path: string) {
  if (!pathNames) {
    pathNames = new Map()
    for (const name of Object.keys(styleTokens) as StyleTokenName[]) {
      const { theme, path: tokenPath } = styleTokens[name]
      if (theme && tokenPath) pathNames.set(tokenPath, name)
    }
  }
  return pathNames.get(path)
}

type PaletteValues = { readonly [Name in StyleTokenName]?: string }

/** The explicit values of a scope, those of the enclosing scopes included, for each palette. */
export interface ThemePalettes {
  readonly light: PaletteValues
  readonly dark: PaletteValues
}

const steps = new Map<StyleTokenName, readonly StyleTokenName[]>()
/**
 * The tokens that follow a color: those that derive from it and those on its path, such as the label on a fill. Every
 * color mixes with the text and the surface, so these two lead the tokens on their paths alone.
 */
function stepsOf(name: StyleTokenName) {
  const known = steps.get(name)
  if (known) return known
  const { path } = styleTokens[name]
  const found = new Set<StyleTokenName>([name])
  const names = Object.keys(styleTokens) as StyleTokenName[]
  for (let size = 0; size !== found.size;) {
    size = found.size
    for (const other of names) {
      const token = styleTokens[other]
      const derives = [...found].some(leader => leader !== 'color-text' && leader !== 'color-surface' && token.defaultValue.includes(styleTokens[leader].reference))
      if (derives || path && token.path?.startsWith(`${path}.`)) found.add(other)
    }
  }
  found.delete(name)
  const result = [...found]
  steps.set(name, result)
  return result
}

export const initialValue = (name: StyleTokenName, palette: keyof ThemePalettes): string =>
  palette === 'dark' && styleTokens[name].darkValue || styleTokens[name].defaultValue

/** Puts values over those of `base`. A color that changes leaves the steps of the old one behind. */
function overlay(base: PaletteValues | undefined, own: PaletteValues, palette: keyof ThemePalettes): PaletteValues {
  if (!base) return own
  const next = { ...base, ...own }
  for (const name of Object.keys(own) as StyleTokenName[]) {
    for (const step of stepsOf(name)) if (step in base && !(step in own)) next[step] = initialValue(step, palette)
  }
  return next
}

function flatten(node: unknown, prefix: string, into: Record<string, string>, strict: boolean) {
  if (typeof node !== 'object' || node === null) return
  for (const [key, value] of Object.entries(node)) {
    if (value === undefined) continue
    const path = !prefix ? key : key === 'base' ? prefix : `${prefix}.${key}`
    if (typeof value === 'object' && value !== null) {
      flatten(value, path, into, strict)
      continue
    }
    const name = tokenForPath(path)
    if (typeof value === 'string' && name) into[name] = value
    else if (strict) throw new TypeError(`Theme token is not configurable: ${path}`)
  }
}

/** A frozen copy of a tree of groups. It reads the groups one by one, because they may be reactive, which `structuredClone` refuses. */
function frozenCopy<Tree extends object>(tree: Tree): Readonly<Tree> {
  const entries = Object.entries(tree).map(([key, value]) => [key, typeof value === 'object' && value !== null ? frozenCopy(value) : value])
  return Object.freeze(Object.fromEntries(entries))
}

export function defineTheme(theme: ThemeDefinition): Readonly<ThemeDefinition> {
  flatten(theme.tokens, '', {}, true)
  flatten(theme.darkTokens, '', {}, true)
  const own = (overrides: ThemeOverrides | undefined) => overrides && frozenCopy(overrides)
  return Object.freeze({ ...theme, tokens: own(theme.tokens), ...theme.darkTokens ? { darkTokens: own(theme.darkTokens) } : {} })
}

export interface ThemeScope {
  readonly id: string
  /** The scheme in effect: this scope's own, else the nearest enclosing one. */
  readonly scheme: Readonly<Ref<ColorScheme | undefined>>
  /** The density in effect: this scope's own, else the nearest enclosing one. */
  readonly density: Readonly<Ref<Density | undefined>>
  readonly palettes: Readonly<Ref<ThemePalettes>>
  /** The theme variables of `palettes`. */
  readonly style: Readonly<Ref<CSSProperties>>
}

export const themeScope: InjectionKey<ThemeScope> = Symbol('SectileOpusTheme')

export function useThemeScope() {
  return inject(themeScope, undefined)
}

/** What gives a region without a theme of its own another density. The corners that a theme states stay, as in a theme. */
export function useRegionDensity(density: () => Density | undefined) {
  const scope = useThemeScope()
  return computed(() => {
    const value = density()
    const corners = value && Object.fromEntries(Object.entries(scope?.style.value ?? {}).filter(([name]) => name.includes('radius')))
    return value ? { 'data-opus-density': value, style: corners } : {}
  })
}

/** The values that a theme itself gives each palette. A color that `darkTokens` changes leaves its steps in `tokens` behind. */
export function statedPalettes(theme: ThemeDefinition | undefined): ThemePalettes {
  const light: Record<string, string> = {}
  const own: Record<string, string> = {}
  flatten(theme?.tokens, '', light, false)
  flatten(theme?.darkTokens, '', own, false)
  const dark = { ...light }
  for (const name of Object.keys(own) as StyleTokenName[]) for (const step of stepsOf(name)) delete dark[step]
  return { light, dark: Object.assign(dark, own) }
}

const sized = /^(?:control-height-|font-size-|space-|(?:frame|panel)-padding$)/

export function themePalettes(theme: ThemeDefinition | undefined, parent?: ThemePalettes): ThemePalettes {
  const { light, dark } = statedPalettes(theme)
  // A region with a density of its own leaves the sizes stated around it behind. The corners are the look of the theme.
  const around = (values: PaletteValues | undefined): PaletteValues | undefined => values && theme?.density
    ? Object.fromEntries(Object.entries(values).filter(([name]) => !sized.test(name))) : values
  return { light: overlay(around(parent?.light), light, 'light'), dark: overlay(around(parent?.dark), dark, 'dark') }
}

/**
 * The variables of a scope. A value that the palettes do not share stands behind the switch of its palette: in each scope
 * the token stylesheet leaves the switch in effect invalid, so that its fallback counts, and makes the other one empty.
 */
export function themeStyle({ light, dark }: ThemePalettes): CSSProperties {
  const variables: Record<`--opus-${string}`, string> = {}
  for (const name of Object.keys({ ...light, ...dark }) as StyleTokenName[]) {
    const bright = light[name] ?? initialValue(name, 'light')
    const dim = dark[name] ?? initialValue(name, 'dark')
    variables[styleTokens[name].variable] = bright === dim ? bright : `var(--opus-when-light, ${bright}) var(--opus-when-dark, ${dim})`
  }
  return variables
}
