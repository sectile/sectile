import assert from 'node:assert/strict'
import test from 'node:test'
import { createSSRApp, h } from 'vue'
import { renderToString } from 'vue/server-renderer'
import { MultiThumbSlider, Slider, WindowSplitter } from '@sectile/opus'
import { HostProvider } from '@sectile/vue/host-provider'
import { MultiThumbSliderThumb } from '@sectile/vue/multi-thumb-slider'
import { renderedElements } from './rendered.markup.mjs'

function render(component, props, content) {
  return renderToString(createSSRApp({ render: () => h(component, props, content) }))
}

test('slider roots supply default handles and allow a custom composition', async () => {
  const single = await render(Slider, { label: '밝기', defaultValue: '40' })
  const handles = html => renderedElements(html).filter(({ attrs }) => attrs.get('role') === 'slider')
  assert.deepEqual(handles(single).map(({ attrs }) => attrs.get('aria-valuenow')), ['40'])
  const range = await render(MultiThumbSlider, { thumbs: ['low', 'high'], defaultValue: ['20', '80'] })
  assert.deepEqual(handles(range).map(({ attrs }) => attrs.get('aria-valuenow')), ['20', '80'])
  // A thumb is named after itself until the application names it, and a composition names its own thumbs.
  const names = html => handles(html).map(({ attrs }) => attrs.get('aria-label'))
  assert.deepEqual(names(range), ['low', 'high'])
  assert.deepEqual(names(await render(MultiThumbSlider, { thumbs: ['low', 'high'], getThumbLabel: id => `${id} price` })), ['low price', 'high price'])
  assert.deepEqual(names(await render(MultiThumbSlider, { thumbs: ['low', 'high'] }, () => ['low', 'high'].map(value =>
    h(MultiThumbSliderThumb, { value, 'aria-label': `own ${value}` })))), ['own low', 'own high'])
  // A text of the values would make the slider higher than its size, and the thumbs tell them already.
  assert.deepEqual([single, range].map(html => renderedElements(html).filter(({ text }) => text !== '')), [[], []])
  const composed = await render(Slider, {}, () => h('span', 'custom slider'))
  assert.match(composed, /custom slider/)
  assert.equal(handles(composed).length, 0)
})

test('sliders and splitters take a reading direction of their own, of their element or of the host', async () => {
  const directions = async (props, host) => {
    const markup = await Promise.all([[Slider, {}], [MultiThumbSlider, { thumbs: ['low', 'high'] }], [WindowSplitter, {}]].map(
      ([component, own]) => render(HostProvider, host, () => h(component, { ...own, ...props })),
    ))
    return markup.map((html) => renderedElements(html).find(({ attrs }) => attrs.get('data-part') === 'root')?.attrs.get('dir'))
  }
  for (const [props, host, expected] of [
    [{}, { direction: 'ltr' }, 'ltr'],
    [{}, { direction: 'rtl' }, 'rtl'],
    [{ dir: 'ltr' }, { direction: 'rtl' }, 'ltr'],
    [{ dir: 'ltr', direction: 'rtl' }, { direction: 'ltr' }, 'rtl'],
  ]) assert.deepEqual(await directions(props, host), [expected, expected, expected])
})

test('an explicit empty slider slot takes precedence over default controls', async () => {
  for (const [component, props] of [[Slider, {}], [MultiThumbSlider, { thumbs: ['low', 'high'] }]]) {
    const html = await render(component, props, () => [])
    assert.doesNotMatch(html, /role="slider"/)
    assert.doesNotMatch(html, /<output/)
  }
})
