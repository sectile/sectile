import { inject, type CSSProperties, type InjectionKey, type Ref } from 'vue'
import { styleTokens, type StyleToken, type ThemeTokenName } from './style-metadata'

type Color = StyleToken<'color'> | `#${string}` | `rgb(${string})` | `rgba(${string})` | `hsl(${string})`
  | `hsla(${string})` | `oklab(${string})` | `oklch(${string})` | `color(${string})`
  | `color-mix(${string})` | `light-dark(${string})` | 'transparent' | 'currentColor'
type Length = StyleToken<'length'> | '0' | `${number}${'px' | 'rem' | 'em' | '%' | 'vw' | 'vh'}`
  | `calc(${string})` | `min(${string})` | `max(${string})` | `clamp(${string})`
type ThemeValues = { color: Color; length: Length; font: string; number: `${number}`; shadow: string }
export type ThemeOverrides = {
  readonly [Key in ThemeTokenName]?: typeof styleTokens[Key]['kind'] extends keyof ThemeValues
    ? ThemeValues[typeof styleTokens[Key]['kind']] : never;
}

export interface ThemeDefinition {
  readonly colorScheme?: 'light' | 'dark' | 'normal' | undefined
  readonly tokens?: ThemeOverrides | undefined
}

export function defineTheme<const Tokens extends ThemeOverrides>(
  theme: ThemeDefinition & { tokens?: Tokens & Record<Exclude<keyof Tokens, ThemeTokenName>, never> },
): Readonly<ThemeDefinition> {
  for (const [name] of Object.entries(theme.tokens ?? {})) {
    if (!Object.hasOwn(styleTokens, name) || !styleTokens[name as ThemeTokenName].theme) {
      throw new TypeError(`Theme token is not configurable: ${name}`)
    }
  }
  return Object.freeze({ ...theme, tokens: theme.tokens && Object.freeze({ ...theme.tokens }) })
}

export interface ThemeScope {
  readonly id: string
  readonly theme: Readonly<Ref<ThemeDefinition>>
  readonly style: Readonly<Ref<CSSProperties>>
}

export const themeScope: InjectionKey<ThemeScope> = Symbol('SectileOpusTheme')

export function useThemeScope() {
  return inject(themeScope, undefined)
}

export function themeStyle(theme: ThemeDefinition): CSSProperties {
  const vars: Record<`--opus-${string}`, string> = {}
  for (const [name, value] of Object.entries(theme.tokens ?? {})) {
    if (typeof value === 'string' && Object.hasOwn(styleTokens, name) && styleTokens[name as ThemeTokenName].theme) {
      vars[styleTokens[name as ThemeTokenName].variable] = value
    }
  }
  return { ...vars, colorScheme: theme.colorScheme }
}
