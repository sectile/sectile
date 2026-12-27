import assert from 'node:assert/strict'
import test from 'node:test'
import { createTheme, measureThemeContrast } from '@sectile/opus'

const accentOf = ({ theme }) => ({ light: theme.tokens.color.accent, dark: theme.darkTokens.color.accent })
const hex = (...channels) => `#${channels.map(channel => channel.toString(16).padStart(2, '0')).join('')}`

test('every main color gives a theme whose texts and marks are read in both palettes', () => {
  let count = 0
  const kept = { light: 0, dark: 0 }
  for (let red = 0; red <= 255; red += 17) for (let green = 0; green <= 255; green += 17) for (let blue = 0; blue <= 255; blue += 17) {
    const main = hex(red, green, blue)
    const generated = createTheme(main)
    const measured = measureThemeContrast(generated.theme)
    for (const palette of ['light', 'dark']) {
      for (const { foreground, background, ratio, required } of measured[palette]) {
        assert.ok(ratio >= required, `${main}, ${palette}: ${foreground} on ${background} has ${ratio}`)
      }
      const { base } = accentOf(generated)[palette]
      if (base === main) kept[palette]++
      // The main color changes only for a stated reason.
      assert.equal(base === main, generated.changes[palette].length === 0, `${main}, ${palette}: ${base}`)
    }
    assert.doesNotMatch(JSON.stringify(generated.theme), /#(?:000000|ffffff)/, `${main} writes a pure black or white`)
    count++
  }
  assert.equal(count, 4096)
  // Most colors stay as they are. A rule that moves more of them than today shows here.
  assert.ok(kept.light > 3000, `${kept.light} stay in the light palette`)
  assert.ok(kept.dark > 2000, `${kept.dark} stay in the dark palette`)
})

test('a bright color stays the fill under a dark label and what is read in it is darker', () => {
  const generated = createTheme('#fee500')
  const { light, dark } = accentOf(generated)
  assert.deepEqual(generated.changes, { light: [], dark: [] })
  assert.equal(light.base, '#fee500')
  assert.equal(dark.base, '#fee500')
  assert.notEqual(light.ink, undefined)
  // On a dark surface the color itself is read.
  assert.equal(dark.ink, undefined)
})

test('a color that needs little darkens for a light label, and a dark one rises from a dark surface', () => {
  assert.deepEqual(createTheme('#3182f6').changes, { light: ['label'], dark: ['label'] })
  assert.deepEqual(createTheme('#1e3a8a').changes, { light: [], dark: ['surface'] })
})

test('a nearly black or white color turns with the palette', () => {
  const black = createTheme('#000000')
  assert.deepEqual(black.changes, { light: ['limit'], dark: ['neutral'] })
  const white = createTheme('#ffffff')
  assert.deepEqual(white.changes, { light: ['neutral'], dark: ['limit'] })
  assert.deepEqual(accentOf(white), accentOf(black))
})

test('a color near the one of a status names that status', () => {
  assert.deepEqual(createTheme('#e5322d').similar, ['danger'])
  assert.deepEqual(createTheme('#7c4a21').similar, ['warning'])
  assert.deepEqual(createTheme('#3182f6').similar, [])
  assert.deepEqual(createTheme('#6b7280').similar, [])
})

test('the main color can have every form of a color text, and its alpha does not count', () => {
  const { theme } = createTheme('#295bae')
  for (const text of ['rgb(41 91 174)', '#295baeff', '#295bae80', ' #295BAE ']) assert.deepEqual(createTheme(text).theme, theme, text)
  assert.throws(() => createTheme('blue'), { name: 'TypeError', message: 'Theme color is not readable: blue' })
  assert.throws(() => createTheme(''), TypeError)
})
