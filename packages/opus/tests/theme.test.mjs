import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { computed, createSSRApp, h, isReactive, reactive, ref } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { DescriptionList, HostPortal, HostProvider, ThemeProvider, defineTheme, measureThemeContrast } from '@sectile/opus'
import { parse } from 'postcss'
import { renderedElements } from './rendered.markup.mjs'

test('nested themes preserve their effective styles when sharing an SSR portal target', async () => {
  const outer = defineTheme({ colorScheme: 'dark', tokens: { color: { surface: '#19232b' }, space: { md: '1rem' } } })
  const inner = defineTheme({ tokens: { color: { surface: '#26344a' } } })
  const app = createSSRApp({
    render: () => h(HostProvider, { portalTarget: '#fixtures' }, {
      default: () => h(ThemeProvider, { theme: outer }, () => [
        h(HostPortal, null, () => h('p', 'outer')),
        h(ThemeProvider, { theme: inner }, () => h(HostPortal, null, () => h('p', 'inner'))),
      ]),
    }),
  })
  const context = {}
  await renderToString(app, context)
  const elements = renderedElements(context.teleports['#fixtures'])
  for (const [text, surface] of [['outer', '#19232b'], ['inner', '#26344a']]) {
    const paragraph = elements.find(element => element.tag === 'p' && element.text === text)
    assert.ok(paragraph, `${text} portal content`)
    const inherited = new Map()
    for (let element = paragraph; element; element = element.parent) {
      const scheme = element.attrs.get('data-opus-color-scheme')
      if (scheme && !inherited.has('scheme')) inherited.set('scheme', scheme)
      const style = element.attrs.get('style')
      if (!style) continue
      const declarations = new Map()
      parse(`x { ${style} }`).walkDecls(({ prop, value }) => { declarations.set(prop, value) })
      for (const [prop, value] of declarations) if (!inherited.has(prop)) inherited.set(prop, value)
    }
    assert.equal(inherited.get('--opus-color-surface'), surface)
    assert.equal(inherited.get('--opus-space-md'), '1rem')
    assert.equal(inherited.get('scheme'), 'dark')
  }
})

test('defineTheme accepts nested groups, freezes them and rejects tokens that are not configurable', () => {
  const input = { color: { accent: { base: '#123456', soft: '#abcdef' }, danger: '#aa0000' }, radius: { md: '0.5rem' } }
  const theme = defineTheme({ tokens: input })
  assert.deepEqual(theme.tokens, input)
  assert.notEqual(theme.tokens, input)
  assert.ok(Object.isFrozen(theme.tokens.color.accent))
  assert.throws(() => defineTheme({ tokens: { color: { sparkle: '#fff' } } }), /not configurable/)
  assert.throws(() => defineTheme({ tokens: { layer: { floating: '1' } } }), /not configurable/)
  assert.ok(defineTheme({ tokens: { motion: { fast: '1s', easeOut: 'linear' }, scrollbar: { size: '0.5rem', thumb: '#aa0000' } } }))
})

test('defineTheme copies reactive tokens, and a theme made in a computed follows them', () => {
  const settings = ref({ light: { color: { accent: { base: '#123456' } } }, dark: { color: { accent: '#abcdef' } } })
  const theme = computed(() => defineTheme({ tokens: settings.value.light, darkTokens: settings.value.dark }))
  const before = theme.value
  assert.deepEqual(before, { tokens: { color: { accent: { base: '#123456' } } }, darkTokens: { color: { accent: '#abcdef' } } })
  assert.ok(!isReactive(before.tokens.color.accent) && Object.isFrozen(before.tokens.color.accent))
  settings.value.light.color.accent.base = '#654321'
  assert.equal(theme.value.tokens.color.accent.base, '#654321')
  assert.equal(before.tokens.color.accent.base, '#123456')
  assert.ok(defineTheme(reactive({ tokens: { radius: { md: '0.5rem' } } })))
})

/** The variables of the innermost scope around a text, as a browser reads them in one palette. */
async function scopeValues(themes, palette) {
  const render = ([theme, ...rest]) => theme ? h(ThemeProvider, { theme }, () => render(rest)) : h('p', 'here')
  const elements = renderedElements(await renderToString(createSSRApp({ render: () => render(themes) })))
  let element = elements.find(candidate => candidate.tag === 'p')
  while (!element.attrs.get('style')) element = element.parent
  const values = {}
  parse(`x { ${element.attrs.get('style')} }`).walkDecls(({ prop, value }) => {
    const both = /^var\(--opus-when-light, (.*)\) var\(--opus-when-dark, (.*)\)$/.exec(value)
    values[prop.replace('--opus-', '')] = both ? both[palette === 'light' ? 1 : 2] : value
  })
  return values
}

test('a theme has one value for both palettes or one for each', async () => {
  const theme = defineTheme({
    tokens: { color: { accent: { base: '#ffd400', on: '#171a1c', ink: '#6b5900' } }, space: { md: '1rem' } },
    darkTokens: { color: { accent: { ink: '#ffd400' }, surface: '#101010' } },
  })
  assert.deepEqual(await scopeValues([theme], 'light'), {
    'color-accent': '#ffd400', 'color-on-accent': '#171a1c', 'color-accent-ink': '#6b5900', 'space-md': '1rem', 'color-surface': '#F8F9FA',
  })
  assert.deepEqual(await scopeValues([theme], 'dark'), {
    'color-accent': '#ffd400', 'color-on-accent': '#171a1c', 'color-accent-ink': '#ffd400', 'space-md': '1rem', 'color-surface': '#101010',
  })
  assert.ok(Object.isFrozen(theme.darkTokens.color.accent))
  assert.throws(() => defineTheme({ darkTokens: { color: { sparkle: '#fff' } } }), /not configurable/)
})

test('a region with a density of its own leaves the sizes stated around it behind and keeps the corners', async () => {
  const outer = defineTheme({ tokens: { radius: { lg: '0' }, space: { md: '2rem' }, control: { height: { md: '4rem' } } } })
  assert.deepEqual(await scopeValues([outer, defineTheme({ density: 'compact' })], 'light'), { 'radius-lg': '0' })
  const own = defineTheme({ density: 'compact', tokens: { space: { md: '1rem' } } })
  assert.deepEqual(await scopeValues([outer, own], 'light'), { 'radius-lg': '0', 'space-md': '1rem' })
  // A table and a list take a density without a theme.
  const list = density => h(ThemeProvider, { theme: outer }, () => h(DescriptionList, { items: [], density }))
  const attributes = async density => renderedElements(await renderToString(createSSRApp({ render: () => list(density) }))).find(({ tag }) => tag === 'dl').attrs
  const compact = await attributes('compact')
  assert.equal(compact.get('data-opus-density'), 'compact')
  assert.match(compact.get('style'), /--opus-radius-lg:0/)
  assert.doesNotMatch(compact.get('style'), /--opus-(?:space|control-height)/)
  const usual = await attributes(undefined)
  assert.equal(usual.has('data-opus-density'), false)
  assert.doesNotMatch(usual.get('style') ?? '', /--opus-radius/)
})

test('a new role color leaves the steps of the enclosing theme behind', async () => {
  const outer = defineTheme({ tokens: { color: { accent: { base: '#ffd400', on: '#171a1c', ink: '#6b5900' }, focus: '#806a00', danger: { ink: '#800000' } } } })
  const inner = defineTheme({ tokens: { color: { accent: '#0a5cff' } } })
  const light = await scopeValues([outer, inner], 'light')
  assert.equal(light['color-accent'], '#0a5cff')
  // The label is a base value, and the others derive from the new color again.
  assert.equal(light['color-on-accent'], '#F9FAFB')
  assert.equal(light['color-accent-ink'], 'var(--opus-color-accent)')
  assert.match(light['color-focus'], /accent-ink/)
  assert.equal(light['color-danger-ink'], '#800000')
  assert.equal((await scopeValues([outer, inner], 'dark'))['color-on-accent'], '#132030')
  // A theme that sets no role color keeps every step, and a dark color takes no step from the light one.
  assert.equal((await scopeValues([outer, defineTheme({ tokens: { space: { md: '1rem' } } })], 'light'))['color-accent-ink'], '#6b5900')
  const both = defineTheme({ tokens: { color: { accent: { base: '#ffd400', ink: '#6b5900' } } }, darkTokens: { color: { accent: '#ffe04d' } } })
  assert.equal((await scopeValues([both], 'light'))['color-accent-ink'], '#6b5900')
  assert.equal((await scopeValues([both], 'dark'))['color-accent-ink'], 'var(--opus-color-accent)')
  // Text and surface lead their own steps, not every color that mixes with them.
  const recolored = await scopeValues([outer, defineTheme({ tokens: { color: { text: '#222222', surface: '#fffdf5' } } })], 'light')
  assert.equal(recolored['color-accent-ink'], '#6b5900')
})

test('every scope that sets a palette switches the values of a theme with it', async () => {
  const css = parse(await readFile(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8'))
  const seen = { light: 0, dark: 0 }
  css.walkDecls('--opus-color-surface', (declaration) => {
    const value = name => declaration.parent.nodes.findLast(node => node.prop === name)?.value.trim()
    const dark = declaration.value.toLowerCase() === '#161b21'
    seen[dark ? 'dark' : 'light']++
    assert.equal(value('--opus-when-light'), dark ? '' : 'initial', declaration.parent.selector)
    assert.equal(value('--opus-when-dark'), dark ? 'initial' : '', declaration.parent.selector)
  })
  assert.deepEqual(seen, { light: 2, dark: 2 })
})

test('the colors of the default theme that lie on one another have the contrast they need', () => {
  const measured = measureThemeContrast()
  for (const palette of ['light', 'dark']) {
    assert.ok(measured[palette].length > 30)
    for (const { foreground, background, ratio, required } of measured[palette]) {
      assert.ok(ratio >= required, `${foreground} on ${background} in the ${palette} palette: ${ratio}`)
    }
  }
})

test('the measured colors are those that the stylesheet derives', () => {
  const pair = (theme, palette, foreground, background) => measureThemeContrast(theme)[palette]
    .find(candidate => candidate.foreground === foreground && candidate.background === background).ratio
  const theme = defineTheme({
    tokens: { color: { accent: { base: 'rgb(255 212 0)', on: 'hsl(0 0% 0%)', ink: 'var(--brand-ink, #000000)' }, surface: '#ffffff' } },
    darkTokens: { color: { accent: '#ffffff', surface: '#000000', text: 'color-mix(in srgb, #ffffff 50%, #000000)', danger: 'lab(50% 0 0)' } },
  })
  assert.equal(pair(theme, 'light', 'color-accent-ink', 'color-surface').toFixed(3), '21.000')
  assert.equal(pair(theme, 'light', 'color-on-accent', 'color-accent').toFixed(2), '14.67')
  assert.equal(pair(theme, 'dark', 'color-accent-ink', 'color-surface').toFixed(3), '21.000')
  assert.equal(pair(theme, 'dark', 'color-text', 'color-surface').toFixed(2), '5.28')
  // A form that is not read has no ratio, so it cannot pass as good.
  assert.equal(pair(theme, 'dark', 'color-danger-ink', 'color-surface'), undefined)
})

test('the reduced-motion durations outrank the inline variables of a theme scope', async () => {
  const css = await readFile(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8')
  assert.match(css, /--opus-motion-fast:\s*0(?:ms|s)?\s*!important/)
  assert.match(css, /--opus-motion-standard:\s*0(?:ms|s)?\s*!important/)
})

test('control heights are one scale of five sizes in each density, and a finger gets the largest one', async () => {
  const { styleTokens } = await import('@sectile/opus')
  const sizes = ['xs', 'sm', 'md', 'lg', 'xl']
  assert.deepEqual(sizes.map(size => styleTokens[`control-height-${size}`].path), sizes.map(size => `control.height.${size}`))
  const css = parse(await readFile(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8'))
  const scales = {}
  css.walkRules(/^(?::root,\s*)?\[data-opus-density/, ({ selector, nodes, parent }) => {
    const name = parent.type === 'atrule' ? parent.params : /="?(\w+)/.exec(selector)[1]
    const height = size => nodes.find(node => node.prop === `--opus-control-height-${size}`)
    scales[name] = sizes.map(size => Number.parseFloat(height(size).value) * 16)
  })
  assert.deepEqual(scales, {
    comfortable: [24, 32, 36, 40, 48], compact: [24, 26, 28, 32, 40], spacious: [28, 36, 44, 52, 60],
    // The target that WCAG 2.5.5 asks for is 44 CSS px, and the size that a control has without one meets it.
    '(pointer:coarse)': [28, 36, 44, 52, 60],
  })
  assert.deepEqual(sizes.map(size => Number.parseFloat(styleTokens[`control-height-${size}`].defaultValue) * 16), scales.comfortable)
  const theme = defineTheme({ tokens: { control: { height: { xs: '1.5rem', xl: '4.5rem' } } } })
  assert.deepEqual(theme.tokens.control.height, { xs: '1.5rem', xl: '4.5rem' })
  assert.throws(() => defineTheme({ tokens: { control: { heightSmall: '2rem' } } }), /not configurable/)
})
