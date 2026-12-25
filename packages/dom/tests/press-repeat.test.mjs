import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPressRepeat } from '../.verification-dist/spin-button.js'

/** A button whose clicks and repetitions are counted, with the listeners that a press leaves on it and on its window. */
function mount(t, { repeats = () => true, markup = '<button>+</button>' } = {}) {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const window = new Window({ url: 'http://localhost/' })
  window.document.body.innerHTML = markup
  const button = window.document.querySelector('button')
  const kept = new Set()
  for (const [name, target] of [['window', window], ['button', button]]) {
    const add = target.addEventListener.bind(target), remove = target.removeEventListener.bind(target)
    target.addEventListener = (type, ...rest) => { kept.add(`${name} ${type}`); add(type, ...rest) }
    target.removeEventListener = (type, ...rest) => { kept.delete(`${name} ${type}`); remove(type, ...rest) }
  }
  const runs = { click: 0, repeat: 0 }
  const connection = createPressRepeat({ button, onRepeat: () => { if (!repeats(runs.repeat)) return false; runs.repeat += 1; return true } })
  button.onclick = event => { if (!event.defaultPrevented) runs.click += 1 }
  const pointer = (type, target = button, fields = {}) => {
    const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, pointerType: 'mouse', ...fields })
    target.dispatchEvent(event)
    return event
  }
  const click = (fields = {}) => { const event = new window.MouseEvent('click', { bubbles: true, cancelable: true, detail: 1, ...fields }); button.dispatchEvent(event); return event }
  return { window, button, connection, runs, pointer, click, idle: () => assert.deepEqual([...kept], ['button pointerdown'], 'nothing is left of the press') }
}

test('a press repeats after a delay, and a short one leaves its step to the click', (t) => {
  const { runs, pointer, click, idle } = mount(t)
  pointer('pointerdown'); t.mock.timers.tick(399); pointer('pointerup'); idle(); click()
  assert.deepEqual(runs, { click: 1, repeat: 0 })

  pointer('pointerdown'); t.mock.timers.tick(400)
  assert.equal(runs.repeat, 1)
  t.mock.timers.tick(50); t.mock.timers.tick(50)
  assert.equal(runs.repeat, 3)
  pointer('pointerup')
  assert.equal(click().defaultPrevented, true)
  assert.deepEqual(runs, { click: 1, repeat: 3 }, 'the click that ends the press adds nothing')
  idle()

  assert.equal(click({ detail: 0 }).defaultPrevented, false)
  assert.equal(runs.click, 2, 'a click without a press runs once')
  t.mock.timers.tick(1000)
  assert.equal(runs.repeat, 3)
})

test('the click of a finished press is awaited for a moment only', (t) => {
  const { runs, pointer, click, idle } = mount(t)
  pointer('pointerdown'); t.mock.timers.tick(400); pointer('pointerup')
  t.mock.timers.tick(400); idle(); click()
  assert.deepEqual(runs, { click: 1, repeat: 1 })
})

test('leaving the button and losing the window stop the repetition, and a return clicks nothing', (t) => {
  for (const stop of ['pointerleave', 'blur']) {
    const { window, button, runs, pointer, click, idle, connection } = mount(t)
    pointer('pointerdown'); t.mock.timers.tick(400); t.mock.timers.tick(50)
    if (stop === 'blur') window.dispatchEvent(new window.Event('blur')); else pointer('pointerleave', button, { bubbles: false })
    t.mock.timers.tick(1000)
    assert.equal(runs.repeat, 2, stop)
    pointer('pointerup'); click()
    assert.deepEqual(runs, { click: 0, repeat: 2 }, stop)
    idle(); connection.disconnect(); t.mock.timers.reset()
  }
})

test('a cancelled press ends at once, also when it becomes scrolling before it repeats', (t) => {
  for (const [held, repeat] of [[[100], 0], [[400, 50], 2]]) {
    const { runs, pointer, idle, connection } = mount(t)
    pointer('pointerdown', undefined, { pointerType: 'touch' }); for (const time of held) t.mock.timers.tick(time); pointer('pointercancel', undefined, { pointerType: 'touch' })
    idle(); t.mock.timers.tick(1000)
    assert.equal(runs.repeat, repeat)
    connection.disconnect(); t.mock.timers.reset()
  }
})

test('the repetition ends when nothing is left to repeat and when the button is disabled', (t) => {
  const bounded = mount(t, { repeats: count => count < 3 })
  bounded.pointer('pointerdown'); t.mock.timers.tick(400); for (let turn = 0; turn < 20; turn += 1) t.mock.timers.tick(50)
  assert.equal(bounded.runs.repeat, 3)
  bounded.pointer('pointerup'); bounded.click(); bounded.idle()
  assert.equal(bounded.runs.click, 0)
  t.mock.timers.reset()

  for (const disable of [button => { button.disabled = true }, button => { button.setAttribute('aria-disabled', 'true') }]) {
    const { button, runs, pointer, idle } = mount(t)
    pointer('pointerdown'); t.mock.timers.tick(400); disable(button); t.mock.timers.tick(50)
    // No event of a disabled button is needed for the end.
    idle(); assert.equal(runs.repeat, 1)
    pointer('pointerdown'); t.mock.timers.tick(1000); idle(); assert.equal(runs.repeat, 1, 'a disabled button starts nothing')
    t.mock.timers.reset()
  }
})

test('only a primary press repeats', (t) => {
  for (const fields of [{ button: 2 }, { button: 1 }, { isPrimary: false }, { ctrlKey: true }]) {
    const { runs, pointer, idle } = mount(t)
    pointer('pointerdown', undefined, fields); idle(); t.mock.timers.tick(1000)
    assert.equal(runs.repeat, 0, JSON.stringify(fields))
    t.mock.timers.reset()
  }
  const { button, runs, pointer, idle } = mount(t)
  button.parentElement.addEventListener('pointerdown', event => { event.preventDefault() }, true)
  pointer('pointerdown'); idle(); t.mock.timers.tick(1000)
  assert.equal(runs.repeat, 0, 'a press that something else handled')
})

test('a second finger does not end the press, and only its own pointer releases it', (t) => {
  const { runs, pointer } = mount(t)
  pointer('pointerdown', undefined, { pointerType: 'touch' }); t.mock.timers.tick(400)
  pointer('pointerdown', undefined, { pointerId: 2, isPrimary: false, pointerType: 'touch' }); pointer('pointerup', undefined, { pointerId: 2, isPrimary: false, pointerType: 'touch' })
  t.mock.timers.tick(50)
  assert.equal(runs.repeat, 2)
  pointer('pointerup', undefined, { pointerType: 'touch' }); t.mock.timers.tick(1000)
  assert.equal(runs.repeat, 2)
})

test('a held touch lets go of its capture and opens no context menu', (t) => {
  const { button, window, pointer, idle } = mount(t, { markup: '<button><svg></svg></button>' })
  const icon = button.firstElementChild, released = []
  Object.assign(icon, { hasPointerCapture: () => true, releasePointerCapture: id => { released.push(id) } })
  const menu = () => { const event = new window.MouseEvent('contextmenu', { bubbles: true, cancelable: true }); button.dispatchEvent(event); return event.defaultPrevented }
  assert.equal(menu(), false)
  pointer('pointerdown', icon, { pointerType: 'touch' })
  assert.deepEqual(released, [1]); assert.equal(menu(), true)
  pointer('pointerup', icon, { pointerType: 'touch' }); idle(); assert.equal(menu(), false)
  pointer('pointerdown', icon); assert.equal(menu(), false, 'a mouse keeps its context menu')
})

test('disconnecting ends a press in progress, also from the repeated action', (t) => {
  const outside = mount(t)
  outside.pointer('pointerdown'); t.mock.timers.tick(400); outside.connection.disconnect(); outside.connection.disconnect(); t.mock.timers.tick(1000)
  assert.equal(outside.runs.repeat, 1)
  outside.pointer('pointerdown'); t.mock.timers.tick(1000)
  assert.equal(outside.runs.repeat, 1)
  t.mock.timers.reset()
  const inside = mount(t, { repeats: () => { inside.connection.disconnect(); return true } })
  inside.pointer('pointerdown'); t.mock.timers.tick(400); t.mock.timers.tick(1000)
  assert.equal(inside.runs.repeat, 1)
})
