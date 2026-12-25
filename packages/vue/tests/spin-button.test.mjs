import assert from 'node:assert/strict'
import test from 'node:test'
import { renderToString } from '@vue/server-renderer'
import { createSSRApp, h } from 'vue'
import {
  SpinButtonDecrement,
  SpinButtonIncrement,
  SpinButtonInput,
  SpinButtonRoot,
} from '../.verification-dist/spin-button.js'

test('Vue spin button renders a native input and optional compound controls', async () => {
  const app = createSSRApp({
    render: () => h(SpinButtonRoot, {
      min: '-1', max: '2', step: '0.5', defaultValue: '0', label: 'Opacity',
    }, {
      default: () => [
        h(SpinButtonDecrement, { label: '줄이기' }, { default: () => '−' }),
        h(SpinButtonInput, { name: 'opacity' }),
        h(SpinButtonIncrement, { 'aria-label': '늘리기' }, { default: () => '+' }),
      ],
    }),
  })
  const html = await renderToString(app)
  assert.match(html, /role="spinbutton"/)
  assert.match(html, /aria-valuemin="-1"/)
  assert.match(html, /aria-valuemax="2"/)
  assert.match(html, /aria-valuenow="0"/)
  assert.match(html, /aria-valuetext="0"/)
  assert.match(html, /name="opacity"/)
  assert.match(html, /data-part="decrement"/)
  assert.match(html, /data-part="increment"/)
  assert.match(html, /aria-label="줄이기"/)
  assert.match(html, /aria-label="늘리기"/)
})

test('Vue spin button disables the step control whose bound the value has reached', async () => {
  const render = async (defaultValue) => renderToString(createSSRApp({
    render: () => h(SpinButtonRoot, { min: '0', max: '2', step: '0.5', defaultValue, label: 'Opacity' }, {
      default: () => [h(SpinButtonDecrement), h(SpinButtonInput), h(SpinButtonIncrement)],
    }),
  }))
  const disabled = (html, part) => new RegExp(`<button(?=[^>]*\\sdisabled[ >=])[^>]*data-part="${part}"`).test(html)
  for (const [value, decrement, increment] of [['0', true, false], ['1', false, false], ['2.0', false, true]]) {
    const html = await render(value)
    assert.equal(disabled(html, 'decrement'), decrement, `decrement at ${value}`)
    assert.equal(disabled(html, 'increment'), increment, `increment at ${value}`)
  }
})
