// A token is [kind, light value, theme-configurable, nested theme path, dark value]. The path names the
// token in `defineTheme` (`color.accent.hover`); a token that is not configurable has none. A dark
// value marks a token that changes with the color scheme; every other color derives from the ones that do.
type TokenTuple = readonly [kind: string, defaultValue: string, theme: boolean, path?: string, dark?: string]

const mix = (color: string, share: number, base: string) => `color-mix(in srgb, var(--opus-color-${color}) ${share}%, var(--opus-color-${base}))`
/** Ink laid over whatever is below, so that one value shows on every layer. */
const ink = (share: number) => `color-mix(in srgb, var(--opus-color-text) ${share}%, transparent)`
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
  // Four roles, no two of them one pixel apart: what stands beside the text, the text and the controls, the title of a
  // container, and the title of a page.
  'font-size-caption': ['length', '0.75rem', true, 'fontSize.caption'],
  'font-size-body': ['length', '0.875rem', true, 'fontSize.body'],
  'font-size-title': ['length', '1rem', true, 'fontSize.title'],
  'font-size-heading': ['length', '1.25rem', true, 'fontSize.heading'],
  // Text takes the regular weight, values, labels and actions the medium one, titles and what is current the semibold one.
  'font-weight-regular': ['number', '400', true, 'fontWeight.regular'],
  'font-weight-medium': ['number', '500', true, 'fontWeight.medium'],
  'font-weight-semibold': ['number', '600', true, 'fontWeight.semibold'],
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
  'color-text-muted': ['color', mix('text', 72, 'surface'), true, 'color.text.muted'],
  'color-placeholder': ['color', mix('text', 69, 'surface'), true, 'color.text.placeholder'],
  'color-disabled': ['color', mix('text', 45, 'surface'), true, 'color.text.disabled'],
  // Three layers, each lighter than the one below in both palettes: the page, the areas on it, and what stands on an area
  // or floats over it, such as a card, a field and a menu. The first and the last derive from the surface.
  'color-surface': ['color', '#F8F9FA', true, 'color.surface', '#161b21'],
  'color-canvas': ['color', mix('text', 4, 'surface'), true, 'color.surface.canvas', 'color-mix(in srgb, var(--opus-color-surface) 68%, #020304)'],
  'color-raised': ['color', 'color-mix(in srgb, var(--opus-color-surface) 20%, #fefeff)', true, 'color.surface.raised', mix('text', 5, 'surface')],
  // A raised part covers what is below it, so its states are the ink laid over its own color.
  'color-raised-hover': ['color', mix('text', 4, 'raised'), true, 'color.surface.raised.hover', mix('text', 7, 'raised')],
  'color-raised-active': ['color', mix('text', 9, 'raised'), true, 'color.surface.raised.active', mix('text', 16, 'raised')],
  // A sunken area, darker than the layer it lies in: the ground of a segmented control and of a slider, a stage, the place of a picture.
  'color-surface-muted': ['color', ink(6), true, 'color.surface.muted', 'rgb(2 3 4 / 32%)'],
  'color-surface-floating': ['color', 'color-mix(in srgb, var(--opus-color-raised) 80%, transparent)', true, 'color.surface.floating'],
  'floating-surface-filter': ['filter', 'blur(0.75rem)', false],
  'color-surface-readonly': ['color', mix('text', 2, 'surface'), true, 'color.surface.readonly'],
  // The states are ink too. A dark layer takes more of it for the same step in lightness.
  'color-surface-hover': ['color', ink(4), true, 'color.surface.hover', ink(7)],
  'color-surface-active': ['color', ink(9), true, 'color.surface.active', ink(16)],
  'color-fill': ['color', ink(8), true, 'color.fill', ink(11)],
  // The part of a rail that a value has not reached, on every layer: a slider in a frame, a meter, a progress bar.
  'color-rail': ['color', ink(16), true, 'color.rail'],
  // What slides in a rail is lighter than the rail in both modes, as everything that lies above something else.
  'color-thumb': ['color', 'var(--opus-color-raised)', true, 'color.thumb', mix('text', 84, 'surface')],
  'color-selected': ['color', ink(6), true, 'color.selected', ink(13)],
  'color-selected-hover': ['color', ink(8), true, 'color.selected.hover', ink(15)],
  'color-selected-active': ['color', ink(10), true, 'color.selected.active', ink(17)],
  // The border frames a control. The divider frames a container and separates its content.
  'color-border': ['color', mix('text', 18, 'surface'), true, 'color.border'],
  'color-border-hover': ['color', mix('text', 38, 'surface'), true, 'color.border.hover'],
  'color-border-strong': ['color', mix('text', 56, 'surface'), true, 'color.border.strong'],
  'scrollbar-thumb': ['color', 'var(--opus-color-border-strong)', true, 'scrollbar.thumb'],
  'scrollbar-track': ['color', 'transparent', true, 'scrollbar.track'],
  'scrollbar-size': ['length', '0.375rem', true, 'scrollbar.size'],
  'color-divider': ['color', mix('text', 12, 'surface'), true, 'color.divider'],
  'color-focus': ['color', mix('accent-ink', 76, 'surface'), true, 'color.focus'],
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
  // A mark or a thumb has no room for a gap, so its ring lies right inside its line.
  'focus-ring-mark-offset': ['length', 'calc(-1 * var(--opus-focus-ring-width) - var(--opus-frame-border-width))', false],
  'focus-ring': ['shadow', 'inset 0 0 0 1px var(--opus-color-focus)', false],
  'focus-ring-danger': ['shadow', 'inset 0 0 0 var(--opus-focus-ring-width) color-mix(in srgb, var(--opus-color-danger-line) 45%, transparent)', false],
  'shadow-raised': ['shadow', '0 1px 2px rgb(23 26 28 / 6%)', true, 'shadow.raised', '0 1px 2px rgb(2 3 4 / 40%)'],
  'shadow-elevated': ['shadow', '0 0 0 1px rgb(32 32 31 / 2%), 0 0.125rem 0.375rem rgb(32 32 31 / 4%), 0 0.5rem 1.5rem rgb(32 32 31 / 12%)', true, 'shadow.elevated', '0 0.5rem 1.5rem rgb(2 3 4 / 45%)'],
  'layer-floating': ['number', '200', false],
  // The sizes below, the spaces and the text sizes are those of the comfortable density. `densities` has the others.
  // The corner of a control is about a third of its height in every density.
  'radius-2xs': ['length', '0.125rem', true, 'radius.2xs'],
  'radius-xs': ['length', '0.25rem', true, 'radius.xs'],
  'radius-sm': ['length', '0.5rem', true, 'radius.sm'],
  'radius-md': ['length', '0.625rem', true, 'radius.md'],
  'radius-lg': ['length', '0.75rem', true, 'radius.lg'],
  'radius-full': ['length', '999px', true, 'radius.full'],
  'panel-radius': ['length', '1rem', true, 'radius.panel'],
  'panel-padding': ['length', 'var(--opus-space-lg)', true, 'space.panel'],
  'control-height-xs': ['length', '1.5rem', true, 'control.height.xs'],
  'control-height-sm': ['length', '2rem', true, 'control.height.sm'],
  'control-height-md': ['length', '2.25rem', true, 'control.height.md'],
  'control-height-lg': ['length', '2.5rem', true, 'control.height.lg'],
  'control-height-xl': ['length', '3rem', true, 'control.height.xl'],
  'icon-size-sm': ['length', '0.875rem', false],
  'icon-size-md': ['length', '1rem', false],
  'icon-size-lg': ['length', '1.25rem', false],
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
  // The compact density has too little height for a button or a chip inside the usual inset.
  'frame-padding': ['length', '0.25rem', true, 'frame.padding'],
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
 * What `prefers-contrast: more` changes: the edges of controls and of containers reach 3:1 on every layer, the inks step up
 * with them, and the focus ring takes the full ink of the accent and a wider line.
 */
const moreContrast = () => ({
  'color-text-muted': mix('text', 80, 'surface'),
  'color-placeholder': mix('text', 75, 'surface'),
  'color-border': mix('text', 58, 'surface'),
  'color-border-hover': mix('text', 72, 'surface'),
  'color-border-strong': mix('text', 85, 'surface'),
  'color-divider': mix('text', 58, 'surface'),
  'color-focus': 'var(--opus-color-accent-ink)',
  'focus-ring-width': '3px',
  'focus-ring': 'inset 0 0 0 var(--opus-focus-ring-width) var(--opus-color-focus)',
} satisfies Partial<Record<keyof typeof definitions, string>>)

const rem = (pixels: number) => `${pixels / 16}rem`
const sizes = (text: readonly number[], heights: readonly number[], space: readonly number[], frame: number, radius: readonly number[], icon: readonly number[]) => {
  const named = (prefix: string, names: string, values: readonly number[]) => names.split(' ').map((name, index) => [`${prefix}${name}`, rem(values[index]!)])
  return Object.fromEntries([
    ...named('font-size-', 'caption body title heading', text),
    ...named('control-height-', 'xs sm md lg xl', heights),
    ...named('space-', '2xs xs sm md lg xl 2xl 3xl', space), ...named('', 'frame-padding', [frame]),
    ...named('', 'radius-2xs radius-xs radius-sm radius-md radius-lg panel-radius', radius),
    ...named('icon-size-', 'sm md lg', icon),
  ]) as { readonly [Name in keyof typeof definitions]?: string }
}
/** What a density other than the comfortable one sets. The compact one keeps the text, which is hard to read any smaller. */
export const densities = /* @__PURE__ */ (() => ({
  compact: sizes([12, 14, 16, 20], [24, 26, 28, 32, 40], [2, 4, 6, 8, 12, 16, 20, 28], 2, [2, 4, 6, 8, 10, 12], [14, 16, 20]),
  spacious: sizes([14, 16, 20, 28], [28, 36, 44, 52, 60], [2, 6, 10, 16, 20, 28, 36, 48], 6, [2, 4, 10, 12, 16, 20], [16, 20, 24]),
}))()

type Definitions = typeof definitions
export type StyleTokenName = keyof Definitions
export type StyleTokenKind = Definitions[StyleTokenName][0]
export type ThemeTokenName = { [Key in StyleTokenName]: Definitions[Key][2] extends true ? Key : never }[StyleTokenName]
type TokenPath<Key extends StyleTokenName> = Definitions[Key] extends readonly [string, string, boolean, infer Path extends string, ...unknown[]] ? Path : undefined
type StyleTokens = {
  readonly [Key in StyleTokenName]: Readonly<{
    kind: Definitions[Key][0]
    defaultValue: Definitions[Key][1]
    /** The dark default where the dark palette has another one. The others keep `defaultValue`, whose references turn dark. */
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
  // The switches of `themeStyle`: a theme writes `var(--opus-when-light, A) var(--opus-when-dark, B)`. An invalid switch
  // gives its fallback and an empty one gives nothing. `light-dark()` is newer than the oldest supported browsers.
  const inLight = ['--opus-when-light: initial', '--opus-when-dark: ']
  const inDark = ['--opus-when-light: ', '--opus-when-dark: initial']
  // A value that derives in another way in each palette is one value with both ways, because every scope declares it.
  const derives = ([, light, , , dark]: TokenTuple) => light.includes('var(') || (dark?.includes('var(') ?? false)
  const value = (tuple: TokenTuple) => tuple[4] !== undefined && derives(tuple)
    ? `var(--opus-when-light, ${tuple[1]}) var(--opus-when-dark, ${tuple[4]})` : tuple[1]
  const based = entries.filter(([, tuple]) => tuple[4] !== undefined && !derives(tuple))
  const light = [...declare(based, tuple => tuple[1]), ...inLight]
  const dark = [...declare(based, tuple => tuple[4]), ...inDark]
  const derived = declare(entries, tuple => derives(tuple) ? value(tuple) : undefined)
  // A table states a density without a theme, so what derives from a size is declared with the sizes too.
  const follows = declare(entries.filter(([, [kind, light]]) => kind === 'length' && Object.keys(densities.compact).some(name => light.includes(`var(--opus-${name})`))), tuple => tuple[1])
  const density = (name: string, values: Readonly<Record<string, string | undefined>>) =>
    block(`[data-opus-density="${name}"]`, [...Object.entries(values).map(([token, size]) => `--opus-${token}: ${size}`), ...follows])
  const comfortable = Object.fromEntries(Object.keys(densities.compact).map(name => [name, definitions[name as StyleTokenName][1]]))
  // A finger needs a larger target than a pointer in every density. 44px at `md` is what WCAG 2.5.5 asks.
  const finger = Object.entries(densities.spacious).filter(([name]) => name.startsWith('control-height-')).map(([name, size]) => `--opus-${name}: ${size}`)
  return block(':root', [...declare(entries, value), ...inLight, 'color-scheme: light dark'])
    + density('comfortable', comfortable) + density('compact', densities.compact) + density('spacious', densities.spacious)
    + `@media (pointer: coarse) {\n${block(':root, [data-opus-density]', finger)}}\n`
    // Direction inherits from the nearest `dir`. Styles read it here rather than from `:dir()`, which a build for browsers
    // without it, an application's own included, replaces with a list of languages that ignores the attribute.
    + block(':root, [dir="ltr"]', ['--opus-direction: 1', '--opus-reading-start: left'])
    + block('[dir="rtl"]', ['--opus-direction: -1', '--opus-reading-start: right'])
    + block('[data-opus-theme], [data-opus-color-scheme]', derived)
    + block('[data-opus-color-scheme="light"], [data-opus-color-scheme="system"]', [...light, 'color-scheme: light'])
    + `@media screen and (prefers-color-scheme: dark) {\n${block(':root:where(:not([data-opus-color-scheme="light"])), [data-opus-color-scheme="system"]', [...dark, 'color-scheme: dark'])}}\n`
    + `@media not print {\n${block('[data-opus-color-scheme="dark"]', [...dark, 'color-scheme: dark'])}}\n`
    + `@media (prefers-contrast: more) {\n${block(':root, [data-opus-theme], [data-opus-color-scheme]',
      Object.entries(moreContrast()).map(([name, value]) => `--opus-${name}: ${value}`))}}\n`
}
