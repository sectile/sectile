import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { createWindowSplitter } from '../.verification-dist/window-splitter.js'
import { createTrackPage } from './support/track.mjs'

/** Two areas that share a surface from 0 to 100, and the line between them. */
function onPage(t, options = {}) {
  const page = createTrackPage(t), surface = page.add(), handle = page.add(surface)
  const splitter = createWindowSplitter({
    root: handle, track: surface, min: '0', max: '100', step: '1', defaultValue: '50', ...options,
  })
  return { ...page, surface, handle, splitter, value: () => splitter.getSnapshot().state.value }
}

test('a splitter tells how its line runs, which is across its areas', (t) => {
  const { handle, splitter } = onPage(t, { label: 'Resize' })
  const read = (name) => handle.getAttribute(name)
  assert.deepEqual(['role', 'aria-orientation', 'aria-valuenow', 'aria-label', 'data-scope', 'data-part'].map(read),
    ['separator', 'vertical', '50', 'Resize', 'window-splitter', 'handle'])
  unwrap(splitter.configure({ min: '20', max: '80', step: '1', orientation: 'vertical' }))
  assert.deepEqual(['role', 'aria-orientation', 'aria-valuemin'].map(read), ['separator', 'horizontal', '20'])
})

test('the keys move the line the way that they point', (t) => {
  const keys = ['ArrowRight', 'ArrowLeft', 'ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End']
  for (const [options, expected] of [
    [{}, ['51', '50', '49', '50', '40', '50', '0', '100']],
    [{ direction: 'rtl' }, ['49', '50', '49', '50', '40', '50', '0', '100']],
    [{ orientation: 'vertical' }, ['51', '50', '51', '50', '60', '50', '0', '100']],
  ]) {
    const { handle, key, value } = onPage(t, options)
    assert.deepEqual(keys.map((name) => { key(handle, name); return value() }), expected, JSON.stringify(options))
  }
})

test('only the line moves the areas, and it stays under the pointer', (t) => {
  for (const [options, points, expected] of [
    [{}, [[52, 0], [62, 0], [-30, 0]], ['50', '60', '0']],
    [{ direction: 'rtl' }, [[52, 0], [62, 0], [110, 0]], ['50', '40', '0']],
    [{ orientation: 'vertical' }, [[0, 52], [0, 62], [0, 160]], ['50', '60', '100']],
  ]) {
    const { surface, handle, down, move, up, value } = onPage(t, options)
    assert.equal(down(surface, 70, 70), false)
    const [start, ...moves] = points
    assert.equal(down(handle, ...start), true)
    assert.deepEqual([value(), handle.captured.has(1)], [expected[0], true])
    for (const [index, point] of moves.entries()) {
      move(handle, ...point)
      assert.equal(value(), expected[index + 1])
    }
    up(handle, 0, 0)
    assert.equal(handle.captured.size, 0)
  }
})
