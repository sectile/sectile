import assert from 'node:assert/strict'
import test from 'node:test'
import { createTheme, defineTheme, explainTheme, measureThemeContrast } from '@sectile/opus'

const accentOf = theme => ({ light: theme.tokens.color.accent, dark: theme.darkTokens.color.accent })
const hex = (...channels) => `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`

/** Every color of the sRGB cube whose channels are multiples of `step`. */
function* mainColors(step) {
  for (let red = 0; red <= 255; red += step) for (let green = 0; green <= 255; green += step) for (let blue = 0; blue <= 255; blue += step) yield hex(red, green, blue)
}

function assertReadable(theme, name) {
  const measured = measureThemeContrast(theme)
  for (const palette of ['light', 'dark']) for (const { foreground, background, ratio, required } of measured[palette]) {
    assert.ok(ratio >= required, `${name}, ${palette}: ${foreground} on ${background} has ${ratio}`)
  }
  assert.doesNotMatch(JSON.stringify(theme), /#(?:000000|ffffff)/, `${name} writes a pure black or white`)
}

test('every main color gives a theme whose texts and marks are read in both palettes', () => {
  let count = 0
  const kept = { light: 0, dark: 0 }
  for (const main of mainColors(17)) {
    const theme = createTheme(main)
    const { changes } = explainTheme(main)
    assertReadable(theme, main)
    for (const palette of ['light', 'dark']) {
      const { base } = accentOf(theme)[palette]
      if (base === main) kept[palette]++
      // The main color changes only for a stated reason.
      assert.equal(base === main, changes[palette].length === 0, `${main}, ${palette}: ${base}`)
    }
    count++
  }
  assert.equal(count, 4096)
  // Most colors stay as they are. A rule that moves more of them than today shows here.
  assert.ok(kept.light > 3000, `${kept.light} stay in the light palette`)
  assert.ok(kept.dark > 2000, `${kept.dark} stay in the dark palette`)
})

test('a bright color stays the fill under a dark label and what is read in it is darker', () => {
  const { light, dark } = accentOf(createTheme('#fee500'))
  assert.deepEqual(explainTheme('#fee500').changes, { light: [], dark: [] })
  assert.equal(light.base, '#fee500')
  assert.equal(dark.base, '#fee500')
  assert.notEqual(light.ink, undefined)
  // On a dark surface the color itself is read.
  assert.equal(dark.ink, undefined)
})

test('a color that needs little darkens for a light label, and a dark one rises from a dark surface', () => {
  assert.deepEqual(explainTheme('#3182f6').changes, { light: ['label'], dark: ['label'] })
  assert.deepEqual(explainTheme('#1e3a8a').changes, { light: [], dark: ['surface'] })
})

test('a nearly black or white color turns with the palette', () => {
  assert.deepEqual(explainTheme('#000000').changes, { light: ['limit'], dark: ['neutral'] })
  assert.deepEqual(explainTheme('#ffffff').changes, { light: ['neutral'], dark: ['limit'] })
  assert.deepEqual(accentOf(createTheme('#ffffff')), accentOf(createTheme('#000000')))
})

test('a color near the one of a status names that status', () => {
  assert.deepEqual(explainTheme('#e5322d').similar, ['danger'])
  assert.deepEqual(explainTheme('#7c4a21').similar, ['warning'])
  assert.deepEqual(explainTheme('#3182f6').similar, [])
  assert.deepEqual(explainTheme('#6b7280').similar, [])
  // The status color that the application wrote counts.
  assert.deepEqual(explainTheme('#3182f6', { tokens: { color: { success: '#2f7ff0' } } }).similar, ['success'])
})

test('the main color can have every form of a color text, and its alpha does not count', () => {
  const theme = createTheme('#295bae')
  for (const text of ['rgb(41 91 174)', '#295baeff', '#295bae80', ' #295BAE ']) assert.deepEqual(createTheme(text), theme, text)
  assert.throws(() => createTheme('blue'), { name: 'TypeError', message: 'Theme color is not readable: blue' })
  assert.throws(() => createTheme(''), TypeError)
})

test('the other values of a theme join the derived ones as in defineTheme', () => {
  const definition = {
    colorScheme: 'dark',
    tokens: { radius: { sm: '0.25rem' }, color: { chart: { series1: '#8457c2' }, accent: { soft: { hover: '#fff1a6' } } } },
    darkTokens: { color: { accent: { soft: { hover: '#4d4210' } } }, space: { md: '0.625rem' } },
  }
  const theme = createTheme('#f5c518', definition)
  assert.equal(theme.colorScheme, 'dark')
  assert.equal(theme.tokens.radius.sm, '0.25rem')
  assert.equal(theme.tokens.color.chart.series1, '#8457c2')
  assert.equal(theme.tokens.color.accent.soft.hover, '#fff1a6')
  assert.equal(theme.darkTokens.color.accent.soft.hover, '#4d4210')
  assert.equal(theme.darkTokens.space.md, '0.625rem')
  assert.equal(theme.tokens.color.accent.base, '#f5c518')
  assertReadable(theme, 'with other values')
  // The result is a finished theme: it is frozen, and it stays the same when it is defined or completed again.
  assert.ok(Object.isFrozen(theme.tokens.color))
  assert.deepEqual(defineTheme(theme), theme)
  assert.deepEqual(createTheme('#f5c518', theme), theme)
  assert.throws(() => createTheme('#f5c518', { tokens: { color: { accent: { hovered: '#ffffff' } } } }), { name: 'TypeError', message: 'Theme token is not configurable: color.accent.hovered' })
})

test('what is derived is read on the values that the application wrote', () => {
  const written = {
    'a colored surface for each palette': { tokens: { color: { surface: '#f4ead5' } }, darkTokens: { color: { surface: '#2a2118' } } },
    'a deeper surface for each palette': { tokens: { color: { surface: '#b9c9b0' } }, darkTokens: { color: { surface: '#3f4b3a' } } },
    'a light surface for both palettes': { tokens: { color: { surface: '#fbfbfc' } } },
    'a dark surface for both palettes': { tokens: { color: { surface: '#14161a' } } },
    'a light text for both palettes': { tokens: { color: { text: '#f1f1f1' } } },
    'a danger color whose label turns': { tokens: { color: { danger: '#ff6b6b' } } },
    'bright status colors': { tokens: { color: { warning: '#ffcc00', success: '#9be15d' } } },
    'a light label': { tokens: { color: { accent: { on: '#fbfbfc' } } } },
    'a dark label': { tokens: { color: { accent: { on: '#15181c' } } } },
    'a fill for each palette': { tokens: { color: { accent: '#ffd400' } }, darkTokens: { color: { accent: '#1e3a8a' } } },
  }
  const missing = (own, result, path = '') => Object.entries(own).filter(([key, value]) => typeof value === 'string'
    ? (typeof result[key] === 'object' ? result[key].base : result[key]) !== value
    : missing(value, result[key], `${path}${key}.`).length)
  for (const [name, definition] of Object.entries(written)) {
    for (const main of mainColors(51)) {
      const theme = createTheme(main, definition)
      assertReadable(theme, `${main} with ${name}`)
      assert.deepEqual(missing(definition, theme), [], `${main} with ${name}`)
    }
  }
})

test('a value for the light palette alone does not reach the dark one', () => {
  // A cream surface needs a darker danger text, which could not be read on the dark surface.
  const theme = createTheme('#295bae', { tokens: { color: { surface: '#e2cfa4' } }, darkTokens: { color: { surface: '#2a2118' } } })
  const plain = createTheme('#295bae', { darkTokens: { color: { surface: '#2a2118' } } })
  assert.deepEqual(measureThemeContrast(theme).dark, measureThemeContrast(plain).dark)
})

test('a value that is not known here is kept, and the others are derived as without it', () => {
  const plain = createTheme('#f5c518')
  const theme = createTheme('#f5c518', { tokens: { color: { surface: 'var(--brand-surface)', accent: { ink: 'var(--brand-ink)' }, danger: 'rgb(255 0 0 / 60%)' } } })
  assert.equal(theme.tokens.color.surface, 'var(--brand-surface)')
  assert.equal(theme.tokens.color.accent.ink.base ?? theme.tokens.color.accent.ink, 'var(--brand-ink)')
  assert.equal(theme.tokens.color.danger, 'rgb(255 0 0 / 60%)')
  assert.equal(theme.tokens.color.text, plain.tokens.color.text)
  assert.equal(theme.tokens.color.accent.base, plain.tokens.color.accent.base)
  assert.equal(theme.tokens.color.accent.on, plain.tokens.color.accent.on)
})
