import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import { MultiThumbSliderRoot } from '../.verification-dist/multi-thumb-slider.js'
import { SliderRange, SliderRoot, SliderThumb, SliderTrack } from '../.verification-dist/slider.js'

test('the root of a slider with one thumb or with several shows that it is disabled or read-only', async () => {
  for (const [root, own] of [[SliderRoot, {}], [MultiThumbSliderRoot, { thumbs: ['low', 'high'] }]]) {
    const markOf = async (state) => {
      const html = await renderToString(createSSRApp({ render: () => h(root, { ...own, ...state }) }))
      return [...html.match(/<div[^>]+data-part="root"[^>]*>/)[0].matchAll(/data-(?:disabled|readonly)/g)].map(String)
    }
    assert.deepEqual(await markOf({}), [])
    assert.deepEqual(await markOf({ disabled: true }), ['data-disabled'])
    assert.deepEqual(await markOf({ readonly: true }), ['data-readonly'])
  }
})

test('Vue slider projects an exact decimal value and compound parts', async () => {
  const app = createSSRApp({
    render: () => h(SliderRoot, { min: '0', max: '1', step: '0.1', defaultValue: '0.4', name: 'opacity' }, {
      default: () => h(SliderTrack, null, { default: () => [h(SliderRange), h(SliderThumb)] }),
    }),
  })
  const html = await renderToString(app)
  assert.match(html, /data-part="track"/)
  assert.match(html, /data-part="range"/)
  assert.match(html, /role="slider"/)
  assert.match(html, /aria-valuenow="0.4"/)
  assert.match(html, /type="range"/)
  assert.match(html, /name="opacity"/)
})
