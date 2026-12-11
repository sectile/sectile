type TokenTuple = readonly [kind: string, defaultValue: string, theme: boolean]

const definitions = {
  'font-sans': ['font', '"Pretendard Variable", Pretendard, "Noto Sans KR", ui-sans-serif, system-ui, sans-serif', true],
  'font-mono': ['font', '"Fira Code Variable", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, "Pretendard Variable", Pretendard, "Noto Sans KR", monospace', true],
  'font-size-caption': ['length', '0.75rem', true],
  'font-size-metadata': ['length', '0.8125rem', true],
  'font-size-body-sm': ['length', '0.875rem', true],
  'font-size-body': ['length', '0.9375rem', true],
  'font-size-lg': ['length', '1.125rem', true],
  'line-height-body': ['number', '1.5', true],
  'color-accent': ['color', '#245b73', true],
  'color-accent-hover': ['color', '#19465c', true],
  'color-accent-active': ['color', '#103346', true],
  'color-accent-soft': ['color', '#e9f1f4', true],
  'color-on-accent': ['color', '#fff', true],
  'color-text': ['color', '#171a1c', true],
  'color-text-muted': ['color', '#62686c', true],
  'color-placeholder': ['color', '#686e72', true],
  'color-disabled': ['color', '#90969a', true],
  'color-surface': ['color', '#F9FAFB', true],
  'color-surface-muted': ['color', '#eef1f3', true],
  'color-surface-floating': ['color', 'color-mix(in srgb, var(--opus-color-surface-muted) 80%, transparent)', false],
  'floating-surface-filter': ['filter', 'blur(0.75rem)', false],
  'color-surface-readonly': ['color', 'color-mix(in srgb, var(--opus-color-surface-muted) 45%, var(--opus-color-surface))', false],
  'color-surface-hover': ['color', '#edf1f3', true],
  'color-surface-active': ['color', '#e8eef1', true],
  'color-hover-shade': ['color', 'color-mix(in srgb, var(--opus-color-accent) 5%, transparent)', false],
  'color-press-shade': ['color', 'color-mix(in srgb, var(--opus-color-accent) 8%, transparent)', false],
  'color-selected': ['color', 'var(--opus-color-accent-soft)', false],
  'color-selected-hover': ['color', 'color-mix(in srgb, var(--opus-color-accent) 12%, var(--opus-color-surface))', false],
  'color-selected-active': ['color', 'color-mix(in srgb, var(--opus-color-accent) 15%, var(--opus-color-surface))', false],
  'color-border': ['color', '#d8dde1', true],
  'color-border-hover': ['color', '#a3abb0', true],
  'color-border-strong': ['color', '#7b8287', true],
  'scrollbar-thumb': ['color', 'var(--opus-color-border-strong)', false],
  'scrollbar-track': ['color', 'transparent', false],
  'scrollbar-size': ['length', '0.375rem', false],
  'color-divider': ['color', 'var(--opus-color-border)', false],
  'color-focus': ['color', '#688495', true],
  'color-success': ['color', '#20654d', true],
  'color-warning': ['color', '#845417', true],
  'color-danger': ['color', '#b53a3a', true],
  'focus-ring-width': ['length', '2px', false],
  'focus-ring-offset': ['length', 'calc(-1 * var(--opus-focus-ring-width) - var(--opus-space-2xs))', false],
  'focus-ring': ['shadow', 'inset 0 0 0 1px var(--opus-color-focus)', false],
  'focus-ring-danger': ['shadow', 'inset 0 0 0 var(--opus-focus-ring-width) color-mix(in srgb, var(--opus-color-danger) 45%, transparent)', false],
  'shadow-elevated': ['shadow', '0 0 0 1px rgb(32 32 31 / 2%), 0 0.125rem 0.375rem rgb(32 32 31 / 4%), 0 0.5rem 1.5rem rgb(32 32 31 / 12%)', true],
  'layer-floating': ['number', '200', false],
  'radius-2xs': ['length', '0.125rem', true],
  'radius-xs': ['length', '0.25rem', true],
  'radius-sm': ['length', '0.5rem', true],
  'radius-md': ['length', '0.75rem', true],
  'radius-lg': ['length', '1rem', true],
  'radius-full': ['length', '999px', true],
  'panel-radius': ['length', '1.25rem', true],
  'control-height': ['length', '3rem', true],
  'control-height-small': ['length', '2.25rem', true],
  'control-height-large': ['length', '3.5rem', true],
  'control-radius': ['length', 'var(--opus-radius-sm)', false],
  'control-padding-inline': ['length', 'var(--opus-space-md)', false],
  'space-2xs': ['length', '0.125rem', true],
  'space-xs': ['length', '0.25rem', true],
  'space-sm': ['length', '0.5rem', true],
  'space-md': ['length', '0.75rem', true],
  'space-lg': ['length', '1rem', true],
  'space-xl': ['length', '1.25rem', true],
  'space-2xl': ['length', '1.5rem', true],
  'space-3xl': ['length', '2rem', true],
  'frame-border-width': ['length', '1px', true],
  'frame-padding': ['length', 'var(--opus-space-xs)', false],
  'tree-leaf-marker': ['image', 'radial-gradient(circle 1.5px, currentColor 95%, transparent)', false],
  'motion-fast': ['time', '140ms', false],
  'motion-standard': ['time', '220ms', false],
  'ease-out': ['easing', 'cubic-bezier(0.2, 0.8, 0.2, 1)', false],
  // A categorical order whose neighbors stay apart in hue, lightness and for color-vision deficiencies.
  'color-chart-series-1': ['color', '#2b6cb0', true],
  'color-chart-series-2': ['color', '#c8682f', true],
  'color-chart-series-3': ['color', '#2a8f6f', true],
  'color-chart-series-4': ['color', '#8457c2', true],
  'color-chart-series-5': ['color', '#c2487a', true],
  'color-chart-series-6': ['color', '#9a7b14', true],
  'color-chart-rise': ['color', '#268275', true],
  'color-meter-secondary': ['color', '#5979a7', true],
  'color-meter-tertiary': ['color', '#7e6492', true],
  'color-media-overlay': ['color', 'rgb(18 23 27 / 82%)', true],
  'color-on-media-overlay': ['color', '#fff', true],
} as const satisfies Record<string, TokenTuple>

type Definitions = typeof definitions
export type StyleTokenName = keyof Definitions
export type StyleTokenKind = Definitions[StyleTokenName][0]
export type ThemeTokenName = { [Key in StyleTokenName]: Definitions[Key][2] extends true ? Key : never }[StyleTokenName]
type StyleTokens = {
  readonly [Key in StyleTokenName]: Readonly<{
    kind: Definitions[Key][0]
    defaultValue: Definitions[Key][1]
    theme: Definitions[Key][2]
    variable: `--opus-${Key}`
    reference: `var(--opus-${Key})`
  }>;
}

export const styleTokens = Object.fromEntries(Object.entries(definitions).map(([name, [kind, defaultValue, theme]]) => {
  const variable = `--opus-${name}`
  return [name, { kind, defaultValue, theme, variable, reference: `var(${variable})` }]
})) as StyleTokens

export type StyleToken<Kind extends StyleTokenKind> = {
  [Key in StyleTokenName]: Definitions[Key][0] extends Kind ? StyleTokens[Key]['reference'] : never;
}[StyleTokenName]

export function styleTokenCss() {
  const tokens = Object.values(styleTokens)
  const declarations = (tokens: readonly StyleTokens[StyleTokenName][]) =>
    tokens.map(({ variable, defaultValue }) => `  ${variable}: ${defaultValue};`).join('\n')
  return `:root {\n${declarations(tokens)}\n}\n[data-opus-theme] {\n${declarations(tokens.filter(token => token.defaultValue.includes('var(')))}\n}\n`
}
