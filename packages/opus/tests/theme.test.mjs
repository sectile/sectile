import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test from 'node:test'
import { fileURLToPath } from 'node:url'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { HostPortal, HostProvider, ThemeProvider, defineTheme } from '@sectile/opus'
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

test('the reduced-motion durations outrank the inline variables of a theme scope', async () => {
  const css = await readFile(fileURLToPath(import.meta.resolve('@sectile/opus/styles.css')), 'utf8')
  assert.match(css, /--opus-motion-fast:\s*0(?:ms|s)?\s*!important/)
  assert.match(css, /--opus-motion-standard:\s*0(?:ms|s)?\s*!important/)
})

test('control heights are one scale of five sizes, each themable and each with its own geometry', async () => {
  const { styleTokens } = await import('@sectile/opus')
  const sizes = ['xs', 'sm', 'md', 'lg', 'xl']
  const heights = sizes.map(size => styleTokens[`control-height-${size}`])
  assert.deepEqual(heights.map(token => token.path), sizes.map(size => `control.height.${size}`))
  const rem = value => Number.parseFloat(value)
  for (let index = 1; index < heights.length; index++) {
    assert.equal(rem(heights[index].defaultValue) - rem(heights[index - 1].defaultValue), 0.5, `${sizes[index]} is one step taller than ${sizes[index - 1]}`)
  }
  // The least target of WCAG 2.5.5 is 44 CSS px, so the size that a control has without one meets it.
  assert.equal(rem(heights[2].defaultValue) * 16, 44)
  const theme = defineTheme({ tokens: { control: { height: { xs: '1.5rem', xl: '4.5rem' } } } })
  assert.deepEqual(theme.tokens.control.height, { xs: '1.5rem', xl: '4.5rem' })
  assert.throws(() => defineTheme({ tokens: { control: { heightSmall: '2rem' } } }), /not configurable/)
})
