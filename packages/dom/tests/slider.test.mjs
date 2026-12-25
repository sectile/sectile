import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { replaceConnection } from '../.verification-dist/connection.js'
import {
  connectSlider,
  createSlider,
  createSliderController,
  getSliderAttributes,
  getSliderInputAttributes,
  tryCreateSlider,
} from '../.verification-dist/slider.js'
import { createTrackPage } from './support/track.mjs'

const percent = { min: '0', max: '100', step: '1' }

/** A slider whose track runs from 0 to 100, with a thumb that is 20 wide. */
function onPage(t, options = {}) {
  const page = createTrackPage(t), track = page.add(), values = []
  const thumb = page.add(track, { left: 40, top: 40, width: 20, height: 20 })
  const slider = createSlider({ ...percent, root: thumb, track, onValueChange: ({ value }) => values.push(value), ...options })
  return { ...page, track, thumb, slider, values, value: () => slider.getSnapshot().state.value }
}

test('a slider shows its value on the thumb, also in what a server renders', (t) => {
  let updates = 0
  const { thumb, slider, key } = onPage(t, {
    min: '0', max: '1', step: '0.25', label: 'Opacity', defaultValue: '0.25', formatValue: (value) => `${value} of 1`, onUpdate: () => { updates += 1 },
  })
  const read = (...names) => names.map((name) => thumb.getAttribute(name))
  assert.deepEqual(read('role', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-label', 'aria-orientation', 'data-scope', 'data-part'),
    ['slider', '0', '1', '0.25', '0.25 of 1', 'Opacity', 'horizontal', 'slider', 'thumb'])
  assert.equal(thumb.tabIndex, 0)
  assert.equal(key(thumb, 'ArrowRight'), true)
  assert.deepEqual([read('aria-valuenow', 'aria-valuetext'), updates], [['0.5', '0.5 of 1'], 1])
  unwrap(slider.configure({ min: '0', max: '2', step: '1', orientation: 'vertical', disabled: true }))
  assert.deepEqual(read('aria-valuenow', 'aria-valuetext', 'aria-label', 'aria-orientation', 'aria-disabled', 'data-disabled'), ['1', '1', null, 'vertical', 'true', ''])
  assert.equal(thumb.tabIndex, -1)
  assert.equal(slider.range.upper, '2')

  const controller = unwrap(createSliderController({ ...percent, defaultValue: '3', readOnly: true, label: 'Volume' }))
  const attributes = getSliderAttributes(controller, { scope: 'player', part: 'volume' })
  assert.deepEqual([attributes['aria-valuenow'], attributes['aria-readonly'], attributes['aria-label'], attributes['data-scope'], attributes['data-part'], attributes.tabindex],
    ['3', 'true', 'Volume', 'player', 'volume', 0])
  const input = getSliderInputAttributes(controller, { name: 'volume' })
  assert.deepEqual([input.type, input.name, input.min, input.max, input.step, input.value], ['range', 'volume', '0', '100', '1', '3'])
  assert.equal(tryCreateSlider({ min: '1', max: '0', step: '1', root: thumb }).error.code, 'inverted-bounds')
})

test('the keys follow the direction of the slider and leave the others to the page', (t) => {
  const steps = (thumb, key, value) => ['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'PageUp', 'PageDown', 'Home', 'End'].map((name) => {
    assert.equal(key(thumb, name), true, name)
    return value()
  })
  for (const [options, expected] of [
    [{}, ['51', '50', '51', '50', '60', '50', '0', '100']],
    [{ page: 5 }, ['51', '50', '51', '50', '55', '50', '0', '100']],
    [{ direction: 'rtl' }, ['49', '50', '51', '50', '60', '50', '0', '100']],
    [{ orientation: 'vertical', direction: 'rtl' }, ['51', '50', '51', '50', '60', '50', '0', '100']],
  ]) {
    const { thumb, key, value } = onPage(t, { defaultValue: '50', ...options })
    assert.deepEqual(steps(thumb, key, value), expected, JSON.stringify(options))
    assert.equal(key(thumb, 'Enter'), false)
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey']) assert.equal(key(thumb, 'ArrowLeft', { [modifier]: true }), false)
    assert.equal(value(), '100')
  }

  // A read-only slider uses its keys up, or the page would scroll. A disabled one has none.
  const { thumb, key, value, slider } = onPage(t, { defaultValue: '50', readOnly: true })
  assert.deepEqual([key(thumb, 'ArrowUp'), value()], [true, '50'])
  unwrap(slider.configure({ ...percent, disabled: true }))
  assert.deepEqual([key(thumb, 'ArrowUp'), value()], [false, '50'])
  unwrap(slider.configure(percent))
  const inner = thumb.ownerDocument.createElement('button')
  inner.addEventListener('keydown', (event) => { event.preventDefault() })
  thumb.append(inner)
  key(inner, 'ArrowUp')
  assert.equal(value(), '50')
})

test('a press on the track brings the thumb to the pointer', (t) => {
  for (const [options, points, expected] of [
    [{}, [[75, 0], [130, 0], [-9, 0]], ['75', '100', '0']],
    [{ direction: 'rtl' }, [[25, 0], [130, 0], [60.4, 0]], ['75', '0', '40']],
    [{ orientation: 'vertical', direction: 'rtl' }, [[0, 0], [0, 70], [0, 200]], ['100', '30', '0']],
  ]) {
    const { track, thumb, down, up, value, document } = onPage(t, options)
    for (const [index, [x, y]] of points.entries()) {
      assert.equal(down(track, x, y), true)
      assert.equal(value(), expected[index])
      assert.equal(document.activeElement, thumb)
      up(track, x, y)
    }
    assert.equal(track.captured.size, 0)
  }
})

test('a press on the thumb changes nothing, and the thumb keeps its distance to the pointer', (t) => {
  const { track, thumb, down, move, up, value, values, slider, document } = onPage(t, { defaultValue: '50' })
  thumb.innerHTML = '<span></span>'
  assert.equal(down(thumb.firstChild, 57), true)
  assert.deepEqual([value(), document.activeElement, track.captured.has(1)], ['50', thumb, true])
  move(track, 57)
  assert.deepEqual(values, [])
  move(track, 60)
  move(track, 10)
  move(track, -40)
  assert.deepEqual(values, ['53', '3', '0'])
  up(track, 10)
  assert.equal(track.captured.size, 0)
  // Another range takes effect while the thumb is held.
  unwrap(slider.syncControlledValues({}))
  down(thumb, 5)
  unwrap(slider.configure({ min: '0', max: '10', step: '1' }))
  move(track, 55)
  assert.equal(value(), '5')
})

test('a slider has one pointer and lets go of it', (t) => {
  const { track, down, move, up, cancel, lose, value, slider, attached } = onPage(t)
  assert.equal(down(track, 75, 0, { button: 2 }), false)
  assert.equal(down(track, 75, 0, { isPrimary: false }), false)
  assert.equal(value(), '0')
  down(track, 30)
  down(track, 70, 0, { pointerId: 2 })
  move(track, 70, 0, { pointerId: 2 })
  up(track, 70, 0, { pointerId: 2 })
  assert.deepEqual([value(), track.captured.has(1)], ['30', true])
  for (const end of [up, cancel, lose]) {
    down(track, 30)
    end(track, 40)
    move(track, 60)
    assert.deepEqual([value(), track.captured.size], ['30', 0])
  }
  down(track, 30)
  unwrap(slider.configure({ ...percent, readOnly: true }))
  assert.equal(track.captured.size, 0, 'a drag ends when it is no longer allowed')
  move(track, 90)
  assert.equal(down(track, 90), false)
  assert.equal(value(), '30')
  unwrap(slider.configure(percent))
  track.place.width = 0
  assert.equal(down(track, 50), false)
  track.place.width = 100
  down(track, 50)
  slider.disconnect()
  slider.disconnect()
  assert.deepEqual([track.captured.size, attached()], [0, 0])
  assert.equal(slider.handleEvent('increment'), false)
  assert.equal(value(), '50')
})

test('a drag goes on in the connection that replaces the slider, whichever of the two comes first', (t) => {
  for (const first of ['former', 'next']) {
    const page = createTrackPage(t), track = page.add(), thumb = page.add(track, { left: 0, width: 20 })
    let controller = unwrap(createSliderController(percent)), slider = connectSlider({ controller, root: thumb, track })
    const value = () => controller.getSnapshot().state.value
    const replace = (options) => replaceConnection(() => {
      const former = slider
      if (first === 'former') former.disconnect()
      controller = unwrap(createSliderController({ ...percent, defaultValue: value(), ...options }))
      slider = connectSlider({ controller, root: thumb, track })
      if (first === 'next') former.disconnect()
    })
    page.down(thumb, 7)
    replace({ label: 'Volume' })
    assert.equal(track.captured.has(1), true, first)
    page.move(track, 60)
    assert.equal(value(), '53', 'the distance to the pointer stays as well')
    page.up(track, 60)
    page.move(track, 90)
    assert.deepEqual([value(), track.captured.size], ['53', 0])

    page.down(track, 20)
    replace({ disabled: true })
    assert.equal(track.captured.size, 0, 'a disabled slider ends the drag')
    replace({})
    page.move(track, 80)
    assert.equal(value(), '20')

    page.down(track, 40)
    // The one that takes the drag over leaves in the same replacement.
    replaceConnection(() => {
      const next = connectSlider({ controller, root: thumb, track })
      next.disconnect()
      slider.disconnect()
    })
    assert.deepEqual([track.captured.size, page.attached()], [0, 0], first)
  }
})

test('the owner of the value keeps the last word on it', (t) => {
  const { thumb, track, key, down, move, value, values, slider } = onPage(t, { value: '50' })
  key(thumb, 'ArrowRight')
  assert.deepEqual([values.splice(0), value(), thumb.getAttribute('aria-valuenow')], [['51'], '50', '50'])
  unwrap(slider.syncControlledValues({ value: '51' }))
  assert.equal(thumb.getAttribute('aria-valuenow'), '51')
  down(track, 80)
  move(track, 90)
  assert.deepEqual([values.splice(0), value()], [['80', '90'], '51'])
  unwrap(slider.configure({ min: '0', max: '40', step: '4' }, { value: '30' }))
  assert.deepEqual([values, value(), thumb.getAttribute('aria-valuemax')], [['32'], '32', '40'])
})

test('a slider takes the name that its author wrote before its own', (t) => {
  const { add } = createTrackPage(t), root = add(), named = add()
  root.setAttribute('aria-label', 'Balance')
  createSlider({ ...percent, root, label: 'Volume' })
  assert.equal(root.getAttribute('aria-label'), 'Balance')
  named.setAttribute('aria-labelledby', 'heading')
  createSlider({ ...percent, root: named, label: 'Volume' })
  assert.equal(named.getAttribute('aria-label'), null)
})
