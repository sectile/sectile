import assert from 'node:assert/strict'
import test from 'node:test'
import { unwrap } from '@sectile/core/result'
import { replaceConnection } from '../.verification-dist/connection.js'
import {
  connectMultiThumbSlider,
  createMultiThumbSlider,
  createMultiThumbSliderController,
  getMultiThumbSliderThumbAttributes,
} from '../.verification-dist/multi-thumb-slider.js'
import { createTrackPage } from './support/track.mjs'

const percent = { min: '0', max: '100', step: '1' }

/** A slider whose track runs from 0 to 100. Each thumb is 20 wide around the value that it starts with. */
function onPage(t, values, options = {}) {
  const page = createTrackPage(t), root = page.add(), track = page.add(root), changes = []
  const thumbs = options.thumbs ?? values.map((_, index) => String.fromCharCode(97 + index))
  const slider = createMultiThumbSlider({
    ...percent, root, track, thumbs, defaultValues: values.map(String), onValuesChange: (next) => changes.push(next), ...options,
  })
  const elements = Object.fromEntries(thumbs.map((id, index) => {
    const place = options.orientation === 'vertical' ? { top: 90 - values[index], left: 40 } : { left: values[index] - 10, top: 40 }
    const element = page.add(track, { ...place, width: 20, height: 20 })
    slider.setThumbAttributes(element, id)
    return [id, element]
  }))
  return { ...page, root, track, slider, changes, elements, values: () => slider.getSnapshot().state.values.map(Number), current: () => slider.getSnapshot().state.cursor.current }
}

test('each thumb shows its value and how far its neighbors let it go, also in what a server renders', (t) => {
  const options = {
    policies: { minGap: 20 }, label: 'Price', getThumbLabel: (id) => `Thumb ${id}`, formatValue: (value, id) => `${id}: ${value}`, orientation: 'vertical',
  }
  const { root, slider, elements: { a, b } } = onPage(t, [20, 80], options)
  const read = (element) => ['role', 'aria-valuemin', 'aria-valuemax', 'aria-valuenow', 'aria-valuetext', 'aria-label', 'aria-orientation'].map((name) => element.getAttribute(name))
  assert.deepEqual([read(a), read(b)], [
    ['slider', '0', '60', '20', 'a: 20', 'Thumb a', 'vertical'], ['slider', '40', '100', '80', 'b: 80', 'Thumb b', 'vertical'],
  ])
  assert.deepEqual([root.getAttribute('role'), root.getAttribute('aria-label'), a.tabIndex, b.tabIndex], ['group', 'Price', 0, 0])
  slider.handleEvent('end')
  assert.deepEqual([read(a)[3], read(b)[1]], ['60', '80'])
  const controller = unwrap(createMultiThumbSliderController({ ...percent, ...options, thumbs: ['a', 'b'], defaultValues: ['60', '80'], disabled: true, readOnly: true }))
  const attributes = getMultiThumbSliderThumbAttributes(controller, 'b')
  assert.deepEqual([attributes['aria-valuemin'], attributes['aria-disabled'], attributes['aria-readonly'], attributes.tabindex], ['80', 'true', 'true', -1])
  assert.throws(() => getMultiThumbSliderThumbAttributes(controller, 'c'), TypeError)

  unwrap(slider.configure({ ...percent, thumbs: ['b', 'c'], disabled: true }))
  assert.deepEqual([slider.domain.ids, slider.getSnapshot().state.values], [['b', 'c'], ['80', '80']])
  assert.deepEqual([read(b), b.tabIndex, root.getAttribute('aria-label')], [['slider', '0', '80', '80', '80', null, 'horizontal'], -1, null])
})

test('the keys move the thumb that has the focus', (t) => {
  for (const [options, expected] of [
    [{}, [81, 80, 81, 80, 20, 100]],
    [{ direction: 'rtl' }, [79, 80, 81, 80, 20, 100]],
    [{ direction: 'rtl', orientation: 'vertical' }, [81, 80, 81, 80, 20, 100]],
  ]) {
    const { elements: { a, b }, key, values, current } = onPage(t, [20, 80], options)
    b.focus()
    assert.equal(current(), 'b')
    assert.deepEqual(['ArrowRight', 'ArrowLeft', 'ArrowUp', 'ArrowDown', 'Home', 'End'].map((name) => {
      assert.equal(key(b, name), true)
      return values()[1]
    }), expected, JSON.stringify(options))
    a.focus()
    key(a, 'ArrowUp')
    assert.deepEqual(values(), [21, 100])
    for (const name of ['Tab', 'PageUp']) assert.equal(key(a, name), false)
    assert.equal(key(a, 'ArrowUp', { ctrlKey: true }), false)
  }
})

test('the application draws the new values also when its value callback fails', (t) => {
  const failure = new Error('value callback failed')
  let draw = () => {}
  const { slider, elements, values } = onPage(t, [20, 60], { onValuesChange: () => { throw failure }, onUpdate: () => { draw() } })
  draw = () => { for (const [id, element] of Object.entries(elements)) slider.setThumbAttributes(element, id) }
  assert.throws(() => slider.handleEvent({ type: 'set-tick', id: 'a', tick: 30 }), error => error === failure)
  assert.deepEqual([values(), elements.a.getAttribute('aria-valuenow'), elements.b.getAttribute('aria-valuemin')], [[30, 60], '30', '30'])
})

test('the focus follows an event that moves to another thumb, unless the application took it elsewhere', (t) => {
  const { elements: { a, b }, slider, document, current } = onPage(t, [20, 80])
  assert.equal(slider.handleEvent('next-thumb'), true)
  assert.deepEqual([current(), document.activeElement], ['b', b])
  slider.handleEvent({ type: 'set-tick', id: 'a', tick: 30 })
  assert.deepEqual([current(), document.activeElement], ['a', a])
  slider.handleEvent('increment')
  slider.focusCurrent()
  assert.equal(document.activeElement, a)

  const page = createTrackPage(t), root = page.add(), other = page.add(), thumb = page.add(root), next = page.add(root)
  other.tabIndex = 0
  const guarded = createMultiThumbSlider({ ...percent, root, thumbs: ['a', 'b'], onUpdate: () => { other.focus() } })
  guarded.setThumbAttributes(thumb, 'a')
  guarded.setThumbAttributes(next, 'b')
  guarded.handleEvent('next-thumb')
  assert.equal(page.document.activeElement, other)
  // An element that shows another thumb brings the focus along, and one that is let go of is no thumb any more.
  next.focus()
  guarded.setThumbAttributes(next, 'a')
  assert.equal(guarded.getSnapshot().state.cursor.current, 'a')
  guarded.releaseThumb(next, 'b')
  guarded.releaseThumb(next, 'a')
  other.focus()
  guarded.handleEvent('next-thumb')
  next.focus()
  assert.equal(guarded.getSnapshot().state.cursor.current, 'b')
})

test('a press on the track brings the nearest thumb, and the highlighted one of two that are equally near', (t) => {
  const { track, down, move, up, values, document, elements: { a, b }, slider } = onPage(t, [20, 80])
  assert.equal(down(track, 75, 0), true)
  move(track, 65, 0)
  up(track, 65, 0)
  assert.deepEqual([values(), document.activeElement], [[20, 65], b])
  unwrap(slider.configure({ ...percent, thumbs: ['a', 'b'] }))
  slider.handleEvent({ type: 'set-tick', id: 'b', tick: 60 })
  down(track, 40, 0)
  assert.deepEqual([values(), document.activeElement], [[20, 40], b])
  up(track, 40, 0)
  slider.handleEvent({ type: 'focus', id: 'a' })
  down(track, 30, 0)
  assert.deepEqual([values(), document.activeElement], [[30, 40], a])
})

test('a pressed thumb stays where it is and keeps its distance to the pointer', (t) => {
  for (const options of [{}, { orientation: 'vertical' }]) {
    const { track, down, move, changes, values, elements: { b }, document } = onPage(t, [20, 80], options)
    const at = (value) => options.orientation === 'vertical' ? [50, 100 - value] : [value, 50]
    b.innerHTML = '<span></span>'
    assert.equal(down(b.firstChild, ...at(76)), true)
    assert.deepEqual([changes, document.activeElement, track.captured.has(1)], [[], b, true])
    move(track, ...at(76))
    assert.deepEqual(changes, [])
    // The pointer goes past the other thumb, which stops the one that it holds.
    move(track, ...at(12))
    assert.deepEqual(values(), [20, 20])
    move(track, ...at(46))
    assert.deepEqual(values(), [20, 50])
  }
})

test('the nearer one of two targets that lie over each other is pressed', (t) => {
  for (const options of [{}, { orientation: 'vertical' }]) {
    const { track, down, move, up, values, elements: { a, b }, current } = onPage(t, [70, 80], { ...options, policies: { minGap: 10 } })
    const at = (value) => options.orientation === 'vertical' ? [50, 100 - value] : [value, 50]
    down(b, ...at(72))
    assert.equal(current(), 'a')
    const measured = a.measured
    move(track, ...at(62))
    assert.deepEqual([values(), a.measured], [[60, 80], measured])
    up(track, ...at(62))
    // Exactly between the two the one that the browser found has it.
    for (const [element, id] of [[b, 'b'], [a, 'a']]) {
      down(element, ...at(75))
      assert.equal(current(), id)
      up(track, ...at(75))
    }
  }
})

test('one of several thumbs in one place is taken by the side that the pointer moves to', (t) => {
  for (const [start, to, expected, taken] of [
    [[100, 100, 100], 60, [60, 100, 100], 'a'], [[0, 0, 0], 40, [0, 0, 40], 'c'],
    [[50, 50, 100], 70, [50, 70, 100], 'b'], [[50, 50, 100], 30, [30, 50, 100], 'a'], [[50, 50, 50], 80, [50, 50, 80], 'c'],
  ]) {
    for (const pressed of ['a', 'b', 'track']) {
      const { track, down, move, up, changes, values, elements, document } = onPage(t, start, { defaultHighlightedValue: 'b' })
      const from = start[0]
      down(pressed === 'track' ? track : elements[pressed], from, pressed === 'track' ? 0 : 50)
      assert.notEqual(document.activeElement, document.body)
      move(track, from)
      assert.deepEqual(changes, [], 'nothing is decided before the pointer moves')
      move(track, to)
      assert.deepEqual([values(), document.activeElement], [expected, elements[taken]], `${start} ${pressed} to ${to}`)
      // The thumb that was taken stays with the pointer on its way back.
      move(track, from)
      assert.deepEqual(values(), start)
      up(track, from)
    }
  }
  // Thumbs that may pass each other are as the person sees them.
  const { track, down, move, values, elements } = onPage(t, [50, 50], { policies: { allowCross: true } })
  down(elements.b, 50)
  move(track, 30)
  assert.deepEqual(values(), [50, 30])
})

test('a slider has one pointer and lets go of it with the thumb or the right to move it', (t) => {
  const { track, down, move, up, cancel, values, slider, attached } = onPage(t, [20, 80])
  assert.equal(down(track, 40, 0, { button: 2 }), false)
  down(track, 30, 0)
  down(track, 70, 0, { pointerId: 2 })
  move(track, 70, 0, { pointerId: 2 })
  up(track, 70, 0, { pointerId: 2 })
  assert.deepEqual([values(), track.captured.has(1)], [[30, 80], true])
  cancel(track, 40, 0)
  move(track, 60, 0)
  assert.deepEqual([values(), track.captured.size], [[30, 80], 0])
  down(track, 40, 0)
  unwrap(slider.configure({ ...percent, thumbs: ['a', 'b', 'c'] }))
  move(track, 50, 0)
  assert.deepEqual(values(), [50, 80, 80])
  unwrap(slider.configure({ ...percent, thumbs: ['b', 'c'] }))
  move(track, 10, 0)
  assert.deepEqual([values(), track.captured.size], [[80, 80], 0])
  down(track, 60, 0)
  unwrap(slider.configure({ ...percent, thumbs: ['b', 'c'], readOnly: true }))
  assert.deepEqual([track.captured.size, down(track, 40, 0)], [0, false])
  unwrap(slider.configure({ ...percent, thumbs: ['b', 'c'] }))
  down(track, 40, 0)
  slider.disconnect()
  slider.disconnect()
  assert.deepEqual([track.captured.size, attached(), slider.handleEvent('increment')], [0, 0, false])
})

test('a dragged thumb stays with the pointer in the connection that replaces the slider, whichever comes first', (t) => {
  for (const first of ['former', 'next']) {
    const page = createTrackPage(t), root = page.add()
    const connect = (thumbs, defaultValues) => {
      const controller = unwrap(createMultiThumbSliderController({ ...percent, thumbs, defaultValues }))
      return connectMultiThumbSlider({ controller, root })
    }
    let slider = connect(['low', 'high'], ['10', '90'])
    const values = () => slider.getSnapshot().state.values
    const replace = (...next) => replaceConnection(() => {
      const former = slider
      if (first === 'former') former.disconnect()
      slider = connect(...next)
      if (first === 'next') former.disconnect()
    })
    page.down(root, 70)
    replace(['low', 'high'], ['10', '70'])
    // Nearer to the other thumb, yet the pointer still holds the one it pressed.
    page.move(root, 12)
    assert.deepEqual([values(), root.captured.has(1)], [['10', '12'], true], first)
    replace(['low'], ['10'])
    assert.equal(root.captured.size, 0, 'the drag ends with its thumb')
    page.move(root, 50)
    assert.deepEqual(values(), ['10'])
    slider.disconnect()
    assert.equal(page.attached(), 0)
  }
})

test('the owner of the values keeps the last word on them', (t) => {
  const { slider, changes, elements: { a, b }, key, values, track, down } = onPage(t, [20, 80], { values: ['20', '80'], defaultValues: undefined })
  b.focus()
  key(b, 'ArrowLeft')
  assert.deepEqual([changes.splice(0), values(), b.getAttribute('aria-valuenow')], [[['20', '79']], [20, 80], '80'])
  unwrap(slider.syncControlledValues({ values: ['20', '79'] }))
  assert.equal(b.getAttribute('aria-valuenow'), '79')
  down(track, 30, 0)
  assert.deepEqual([changes.splice(0), values()], [[['30', '79']], [20, 79]])
  unwrap(slider.syncControlledValues({ values: ['60', '40.5'] }))
  assert.deepEqual([changes, values(), a.getAttribute('aria-valuemax')], [[['60', '60']], [60, 60], '60'])
})
