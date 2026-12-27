// A token is [kind, light value, theme-configurable, nested theme path, dark value]. The path names the
// token in `defineTheme` (`color.accent.hover`); a token that is not configurable has none. A dark
// value marks a base token that changes with the color scheme; every other color derives from them.
type TokenTuple = readonly [kind: string, defaultValue: string, theme: boolean, path?: string, dark?: string]

const mix = (color: string, share: number, base: string) => `color-mix(in srgb, var(--opus-color-${color}) ${share}%, var(--opus-color-${base}))`
// A role color fills an area. Its ink is what is read and its line is an edge or a mark that stands alone, so a theme can
// keep a bright fill whose text and edges are darker. `check:styles` keeps the three apart.
const role = (name: string) => ({
  hover: mix(name, 86, 'text'),
  active: mix(name, 72, 'text'),
  soft: mix(name, 10, 'surface'),
  softHover: mix(name, 17, 'surface'),
  softActive: mix(name, 24, 'surface'),
  ink: `var(--opus-color-${name})`,
  inkHover: mix(`${name}-ink`, 86, 'text'),
  line: `var(--opus-color-${name}-ink)`,
})
const accent = role('accent')
const success = role('success')
const warning = role('warning')
const danger = role('danger')

const definitions = {
  'font-sans': ['font', '"Pretendard Variable", Pretendard, "Noto Sans KR", ui-sans-serif, system-ui, sans-serif', true, 'font.sans'],
  'font-mono': ['font', '"Fira Code Variable", "Fira Code", "SFMono-Regular", Consolas, "Liberation Mono", Menlo, "Pretendard Variable", Pretendard, "Noto Sans KR", monospace', true, 'font.mono'],
  'font-size-caption': ['length', '0.75rem', true, 'fontSize.caption'],
  'font-size-metadata': ['length', '0.8125rem', true, 'fontSize.metadata'],
  'font-size-body-sm': ['length', '0.875rem', true, 'fontSize.bodySm'],
  'font-size-body': ['length', '0.9375rem', true, 'fontSize.body'],
  'font-size-lg': ['length', '1.125rem', true, 'fontSize.lg'],
  // Descriptions take the regular weight, values and the rows of a list the medium one, labels and actions the semibold
  // one, titles and what is current the bold one.
  'font-weight-regular': ['number', '400', true, 'fontWeight.regular'],
  'font-weight-medium': ['number', '500', true, 'fontWeight.medium'],
  'font-weight-semibold': ['number', '600', true, 'fontWeight.semibold'],
  'font-weight-bold': ['number', '650', true, 'fontWeight.bold'],
  'line-height-body': ['number', '1.5', true, 'lineHeight.body'],
  'color-accent': ['color', '#5046fa', true, 'color.accent', '#a8a3ff'],
  'color-accent-hover': ['color', accent.hover, true, 'color.accent.hover'],
  'color-accent-active': ['color', accent.active, true, 'color.accent.active'],
  'color-accent-soft': ['color', accent.soft, true, 'color.accent.soft'],
  'color-accent-soft-hover': ['color', accent.softHover, true, 'color.accent.soft.hover'],
  'color-accent-soft-active': ['color', accent.softActive, true, 'color.accent.soft.active'],
  'color-accent-ink': ['color', accent.ink, true, 'color.accent.ink'],
  'color-accent-ink-hover': ['color', accent.inkHover, true, 'color.accent.ink.hover'],
  'color-accent-line': ['color', accent.line, true, 'color.accent.line'],
  'color-on-accent': ['color', '#F9FAFB', true, 'color.accent.on', '#132030'],
  'color-text': ['color', '#171a1c', true, 'color.text', '#edf2f6'],
  'color-text-muted': ['color', mix('text', 66, 'surface'), true, 'color.text.muted'],
  'color-placeholder': ['color', mix('text', 62, 'surface'), true, 'color.text.placeholder'],
  'color-disabled': ['color', mix('text', 45, 'surface'), true, 'color.text.disabled'],
  'color-surface': ['color', '#F9FAFB', true, 'color.surface', '#151b22'],
  'color-surface-muted': ['color', mix('text', 5, 'surface'), true, 'color.surface.muted'],
  'color-surface-floating': ['color', 'color-mix(in srgb, var(--opus-color-surface-muted) 80%, transparent)', true, 'color.surface.floating'],
  'floating-surface-filter': ['filter', 'blur(0.75rem)', false],
  'color-surface-readonly': ['color', 'color-mix(in srgb, var(--opus-color-surface-muted) 45%, var(--opus-color-surface))', true, 'color.surface.readonly'],
  'color-surface-hover': ['color', mix('text', 6, 'surface'), true, 'color.surface.hover'],
  'color-surface-active': ['color', mix('text', 8, 'surface'), true, 'color.surface.active'],
  'color-hover-shade': ['color', 'color-mix(in srgb, var(--opus-color-accent) 5%, transparent)', true, 'color.shade.hover'],
  'color-press-shade': ['color', 'color-mix(in srgb, var(--opus-color-accent) 8%, transparent)', true, 'color.shade.press'],
  'color-selected': ['color', 'var(--opus-color-accent-soft)', true, 'color.selected'],
  'color-selected-hover': ['color', mix('accent', 12, 'surface'), true, 'color.selected.hover'],
  'color-selected-active': ['color', mix('accent', 14, 'surface'), true, 'color.selected.active'],
  'color-border': ['color', mix('text', 14, 'surface'), true, 'color.border'],
  'color-border-hover': ['color', mix('text', 38, 'surface'), true, 'color.border.hover'],
  'color-border-strong': ['color', mix('text', 56, 'surface'), true, 'color.border.strong'],
  'scrollbar-thumb': ['color', 'var(--opus-color-border-strong)', true, 'scrollbar.thumb'],
  'scrollbar-track': ['color', 'transparent', true, 'scrollbar.track'],
  'scrollbar-size': ['length', '0.375rem', true, 'scrollbar.size'],
  'color-divider': ['color', 'var(--opus-color-border)', true, 'color.divider'],
  'color-focus': ['color', mix('accent-ink', 70, 'surface'), true, 'color.focus'],
  'color-success': ['color', '#20654d', true, 'color.success', '#82d5b2'],
  'color-success-hover': ['color', success.hover, true, 'color.success.hover'],
  'color-success-active': ['color', success.active, true, 'color.success.active'],
  'color-success-soft': ['color', success.soft, true, 'color.success.soft'],
  'color-success-soft-hover': ['color', success.softHover, true, 'color.success.soft.hover'],
  'color-success-soft-active': ['color', success.softActive, true, 'color.success.soft.active'],
  'color-success-ink': ['color', success.ink, true, 'color.success.ink'],
  'color-success-ink-hover': ['color', success.inkHover, true, 'color.success.ink.hover'],
  'color-success-line': ['color', success.line, true, 'color.success.line'],
  'color-on-success': ['color', '#F9FAFB', true, 'color.success.on', '#132030'],
  'color-warning': ['color', '#845417', true, 'color.warning', '#f1c988'],
  'color-warning-hover': ['color', warning.hover, true, 'color.warning.hover'],
  'color-warning-active': ['color', warning.active, true, 'color.warning.active'],
  'color-warning-soft': ['color', warning.soft, true, 'color.warning.soft'],
  'color-warning-soft-hover': ['color', warning.softHover, true, 'color.warning.soft.hover'],
  'color-warning-soft-active': ['color', warning.softActive, true, 'color.warning.soft.active'],
  'color-warning-ink': ['color', warning.ink, true, 'color.warning.ink'],
  'color-warning-ink-hover': ['color', warning.inkHover, true, 'color.warning.ink.hover'],
  'color-warning-line': ['color', warning.line, true, 'color.warning.line'],
  'color-on-warning': ['color', '#F9FAFB', true, 'color.warning.on', '#132030'],
  'color-danger': ['color', '#b53a3a', true, 'color.danger', '#ff9b9d'],
  'color-danger-hover': ['color', danger.hover, true, 'color.danger.hover'],
  'color-danger-active': ['color', danger.active, true, 'color.danger.active'],
  'color-danger-soft': ['color', danger.soft, true, 'color.danger.soft'],
  'color-danger-soft-hover': ['color', danger.softHover, true, 'color.danger.soft.hover'],
  'color-danger-soft-active': ['color', danger.softActive, true, 'color.danger.soft.active'],
  'color-danger-ink': ['color', danger.ink, true, 'color.danger.ink'],
  'color-danger-ink-hover': ['color', danger.inkHover, true, 'color.danger.ink.hover'],
  'color-danger-line': ['color', danger.line, true, 'color.danger.line'],
  'color-on-danger': ['color', '#F9FAFB', true, 'color.danger.on', '#132030'],
  'focus-ring-width': ['length', '2px', false],
  'focus-ring-offset': ['length', 'calc(-1 * var(--opus-focus-ring-width) - var(--opus-space-2xs))', false],
  'focus-ring': ['shadow', 'inset 0 0 0 1px var(--opus-color-focus)', false],
  'focus-ring-danger': ['shadow', 'inset 0 0 0 var(--opus-focus-ring-width) color-mix(in srgb, var(--opus-color-danger-line) 45%, transparent)', false],
  'shadow-elevated': ['shadow', '0 0 0 1px rgb(32 32 31 / 2%), 0 0.125rem 0.375rem rgb(32 32 31 / 4%), 0 0.5rem 1.5rem rgb(32 32 31 / 12%)', true, 'shadow.elevated', '0 0.5rem 1.5rem rgb(0 0 0 / 35%)'],
  'layer-floating': ['number', '200', false],
  'radius-2xs': ['length', '0.125rem', true, 'radius.2xs'],
  'radius-xs': ['length', '0.25rem', true, 'radius.xs'],
  'radius-sm': ['length', '0.5rem', true, 'radius.sm'],
  'radius-md': ['length', '0.75rem', true, 'radius.md'],
  'radius-lg': ['length', '1rem', true, 'radius.lg'],
  'radius-full': ['length', '999px', true, 'radius.full'],
  'panel-radius': ['length', '1.25rem', true, 'radius.panel'],
  'control-height-xs': ['length', '1.75rem', true, 'control.height.xs'],
  'control-height-sm': ['length', '2.25rem', true, 'control.height.sm'],
  'control-height-md': ['length', '2.75rem', true, 'control.height.md'],
  'control-height-lg': ['length', '3.25rem', true, 'control.height.lg'],
  'control-height-xl': ['length', '3.75rem', true, 'control.height.xl'],
  'control-radius': ['length', 'var(--opus-radius-sm)', false],
  'control-padding-inline': ['length', 'var(--opus-space-md)', false],
  'space-2xs': ['length', '0.125rem', true, 'space.2xs'],
  'space-xs': ['length', '0.25rem', true, 'space.xs'],
  'space-sm': ['length', '0.5rem', true, 'space.sm'],
  'space-md': ['length', '0.75rem', true, 'space.md'],
  'space-lg': ['length', '1rem', true, 'space.lg'],
  'space-xl': ['length', '1.25rem', true, 'space.xl'],
  'space-2xl': ['length', '1.5rem', true, 'space.2xl'],
  'space-3xl': ['length', '2rem', true, 'space.3xl'],
  'frame-border-width': ['length', '1px', true, 'frame.borderWidth'],
  'frame-padding': ['length', 'var(--opus-space-xs)', false],
  'tree-leaf-marker': ['image', 'radial-gradient(circle 1.5px, currentColor 95%, transparent)', false],
  'motion-fast': ['time', '140ms', true, 'motion.fast'],
  'motion-standard': ['time', '220ms', true, 'motion.standard'],
  'ease-out': ['easing', 'cubic-bezier(0.2, 0.8, 0.2, 1)', true, 'motion.easeOut'],
  // Passes its end by about 4% and returns. `linear()` is newer than the oldest supported browsers.
  'ease-spring': ['easing', 'cubic-bezier(0.34, 1.35, 0.64, 1)', true, 'motion.easeSpring'],
  // A categorical order whose neighbors stay apart in hue, lightness and for color-vision deficiencies.
  'color-chart-series-1': ['color', '#2b6cb0', true, 'color.chart.series1'],
  'color-chart-series-2': ['color', '#c8682f', true, 'color.chart.series2'],
  'color-chart-series-3': ['color', '#2a8f6f', true, 'color.chart.series3'],
  'color-chart-series-4': ['color', '#8457c2', true, 'color.chart.series4'],
  'color-chart-series-5': ['color', '#c2487a', true, 'color.chart.series5'],
  'color-chart-series-6': ['color', '#9a7b14', true, 'color.chart.series6'],
  'color-chart-rise': ['color', '#268275', true, 'color.chart.rise'],
  'color-meter-secondary': ['color', '#5979a7', true, 'color.meter.secondary'],
  'color-meter-tertiary': ['color', '#7e6492', true, 'color.meter.tertiary'],
  'color-media-overlay': ['color', 'rgb(18 23 27 / 82%)', true, 'color.mediaOverlay'],
  'color-on-media-overlay': ['color', '#fff', true, 'color.mediaOverlay.on'],
} as const satisfies Record<string, TokenTuple>

/**
 * What `prefers-contrast: more` changes: boundaries reach 3:1 on the surface and on the muted surface, the inks step up
 * with them, and the focus ring takes the full ink of the accent and a wider line.
 */
const moreContrast = {
  'color-text-muted': mix('text', 80, 'surface'),
  'color-placeholder': mix('text', 75, 'surface'),
  'color-border': mix('text', 55, 'surface'),
  'color-border-hover': mix('text', 70, 'surface'),
  'color-border-strong': mix('text', 85, 'surface'),
  'color-focus': 'var(--opus-color-accent-ink)',
  'focus-ring-width': '3px',
  'focus-ring': 'inset 0 0 0 var(--opus-focus-ring-width) var(--opus-color-focus)',
} as const satisfies Partial<Record<keyof typeof definitions, string>>

type Definitions = typeof definitions
export type StyleTokenName = keyof Definitions
export type StyleTokenKind = Definitions[StyleTokenName][0]
export type ThemeTokenName = { [Key in StyleTokenName]: Definitions[Key][2] extends true ? Key : never }[StyleTokenName]
type TokenPath<Key extends StyleTokenName> = Definitions[Key] extends readonly [string, string, boolean, infer Path extends string, ...unknown[]] ? Path : undefined
type StyleTokens = {
  readonly [Key in StyleTokenName]: Readonly<{
    kind: Definitions[Key][0]
    defaultValue: Definitions[Key][1]
    /** The dark default of a base token; other tokens keep `defaultValue` and derive from the base ones. */
    darkValue: Definitions[Key] extends readonly [string, string, boolean, unknown, infer Dark extends string] ? Dark : undefined
    theme: Definitions[Key][2]
    path: TokenPath<Key>
    variable: `--opus-${Key}`
    reference: `var(--opus-${Key})`
  }>;
}

/** The nested theme paths and the kind of value each one takes. */
export type ThemePathKinds = { [Key in ThemeTokenName as Extract<TokenPath<Key>, string>]: Definitions[Key][0] }

export const styleTokens = Object.fromEntries(Object.entries(definitions as Record<string, TokenTuple>).map(([name, [kind, defaultValue, theme, path, darkValue]]) => {
  const variable = `--opus-${name}`
  return [name, { kind, defaultValue, darkValue, theme, path, variable, reference: `var(${variable})` }]
})) as unknown as StyleTokens

export type StyleToken<Kind extends StyleTokenKind> = {
  [Key in StyleTokenName]: Definitions[Key][0] extends Kind ? StyleTokens[Key]['reference'] : never;
}[StyleTokenName]

/**
 * The generated token stylesheet. The light palette is the default; dark values follow the operating
 * system unless a scope pins `data-opus-color-scheme`. Derived colors are declared again on every scope
 * so they recompute from the base colors that scope sets. Paper is light, so the dark values apply to screens only. Every rule has one class of specificity, so
 * a later rule wins and the application's own `:root` declarations can follow it.
 */
export function styleTokenCss() {
  const entries = Object.entries(definitions as Record<string, TokenTuple>)
  const block = (selector: string, lines: readonly string[]) => `${selector} {\n${lines.map(line => `  ${line};`).join('\n')}\n}\n`
  const declare = (list: typeof entries, value: (tuple: TokenTuple) => string | undefined) =>
    list.flatMap(([name, tuple]) => value(tuple) === undefined ? [] : [`--opus-${name}: ${value(tuple)}`])
  const based = entries.filter(([, tuple]) => tuple[4] !== undefined)
  // The switches of `themeStyle`: a theme writes `var(--opus-when-light, A) var(--opus-when-dark, B)`. An invalid switch
  // gives its fallback and an empty one gives nothing. `light-dark()` is newer than the oldest supported browsers.
  const inLight = ['--opus-when-light: initial', '--opus-when-dark: ']
  const inDark = ['--opus-when-light: ', '--opus-when-dark: initial']
  const light = [...declare(based, tuple => tuple[1]), ...inLight]
  const dark = [...declare(based, tuple => tuple[4]), ...inDark]
  const derived = declare(entries, tuple => tuple[1].includes('var(') ? tuple[1] : undefined)
  return block(':root', [...declare(entries, tuple => tuple[1]), ...inLight, 'color-scheme: light dark'])
    // Direction inherits from the nearest `dir`. Styles read it here rather than from `:dir()`, which a build for browsers
    // without it, an application's own included, replaces with a list of languages that ignores the attribute.
    + block(':root, [dir="ltr"]', ['--opus-direction: 1', '--opus-reading-start: left'])
    + block('[dir="rtl"]', ['--opus-direction: -1', '--opus-reading-start: right'])
    + block('[data-opus-theme], [data-opus-color-scheme]', derived)
    + block('[data-opus-color-scheme="light"], [data-opus-color-scheme="system"]', [...light, 'color-scheme: light'])
    + `@media screen and (prefers-color-scheme: dark) {\n${block(':root:where(:not([data-opus-color-scheme="light"])), [data-opus-color-scheme="system"]', [...dark, 'color-scheme: dark'])}}\n`
    + `@media not print {\n${block('[data-opus-color-scheme="dark"]', [...dark, 'color-scheme: dark'])}}\n`
    + `@media (prefers-contrast: more) {\n${block(':root, [data-opus-theme], [data-opus-color-scheme]',
      Object.entries(moreContrast).map(([name, value]) => `--opus-${name}: ${value}`))}}\n`
}
