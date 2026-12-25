import assert from 'node:assert/strict'
import test from 'node:test'
import * as slider from '../../.verification-dist/slider.js'
import * as splitter from '../../.verification-dist/window-splitter.js'

test('window splitter is the bounded slider algebra under its own names', () => {
  for (const [name, value] of Object.entries(splitter)) assert.equal(value, slider[name.replace('WindowSplitter', 'Slider')], name)
  assert.equal(Object.keys(splitter).length, Object.keys(slider).length)
})
