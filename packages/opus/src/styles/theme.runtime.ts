import { inject, type CSSProperties, type InjectionKey, type Ref } from 'vue'
import { styleTokens, type StyleToken, type StyleTokenName, type ThemePathKinds } from './style-metadata'

type Color = StyleToken<'color'> | `#${string}` | `rgb(${string})` | `rgba(${string})` | `hsl(${string})`
  | `hsla(${string})` | `oklab(${string})` | `oklch(${string})` | `color(${string})`
  | `color-mix(${string})` | `light-dark(${string})` | `var(--${string})` | 'transparent' | 'currentColor'
type Length = StyleToken<'length'> | '0' | `${number}${'px' | 'rem' | 'em' | '%' | 'vw' | 'vh'}`
  | `calc(${string})` | `min(${string})` | `max(${string})` | `clamp(${string})` | `var(--${string})`
type ThemeValues = { color: Color; length: Length; font: string; number: `${number}`; shadow: string }

type ThemePath = keyof ThemePathKinds & string
type Value<Path extends ThemePath> = ThemePathKinds[Path] extends keyof ThemeValues ? ThemeValues[ThemePathKinds[Path]] : never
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

export interface ThemeDefinition {
  readonly colorScheme?: ColorScheme | undefined
  readonly tokens?: ThemeOverrides | undefined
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

function flatten(node: unknown, prefix: string, into: Record<`--opus-${string}`, string>, strict: boolean) {
  if (typeof node !== 'object' || node === null) return
  for (const [key, value] of Object.entries(node)) {
    if (value === undefined) continue
    const path = !prefix ? key : key === 'base' ? prefix : `${prefix}.${key}`
    if (typeof value === 'object' && value !== null) {
      flatten(value, path, into, strict)
      continue
    }
    const name = tokenForPath(path)
    if (typeof value === 'string' && name) into[styleTokens[name].variable] = value
    else if (strict) throw new TypeError(`Theme token is not configurable: ${path}`)
  }
}

function freeze<Tree extends object>(tree: Tree): Readonly<Tree> {
  for (const value of Object.values(tree)) if (typeof value === 'object' && value !== null) freeze(value)
  return Object.freeze(tree)
}

export function defineTheme(theme: ThemeDefinition): Readonly<ThemeDefinition> {
  flatten(theme.tokens, '', {}, true)
  return Object.freeze({ ...theme, tokens: theme.tokens && freeze(structuredClone(theme.tokens)) })
}

export interface ThemeScope {
  readonly id: string
  /** The scheme in effect: this scope's own, else the nearest enclosing one. */
  readonly scheme: Readonly<Ref<ColorScheme | undefined>>
  /** The theme variables of this scope merged over those of the enclosing ones. */
  readonly style: Readonly<Ref<CSSProperties>>
}

export const themeScope: InjectionKey<ThemeScope> = Symbol('SectileOpusTheme')

export function useThemeScope() {
  return inject(themeScope, undefined)
}

export function themeStyle(theme: ThemeDefinition | undefined): CSSProperties {
  const variables: Record<`--opus-${string}`, string> = {}
  flatten(theme?.tokens, '', variables, false)
  return variables
}
