import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createPopover, createPopoverHover } from '../.verification-dist/popover.js'

function setup(options = {}) {
  const window = new Window()
  const document = window.document
  const trigger = document.createElement('button'), root = document.createElement('div'), field = document.createElement('input')
  trigger.textContent = 'Open'
  root.append(field)
  document.body.append(trigger, root)
  const changes = []
  const popover = createPopover({
    root, trigger, position: false, autoFocus: true, hover: createPopoverHover({ openDelay: 100, closeDelay: 50 }), ...options,
    onOpenChange: (open, { inputMethod }) => { changes.push([open, inputMethod]) },
  })
  const pointer = (target, type, pointerType = 'mouse') => target.dispatchEvent(new window.PointerEvent(type, { pointerType }))
  return { window, document, trigger, root, field, popover, changes, pointer }
}

test('A resting pointer opens a popover after its delay and leaving closes it after the grace', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { document, trigger, root, popover, changes, pointer } = setup()
  try {
    pointer(trigger, 'pointerenter')
    t.mock.timers.tick(99)
    assert.equal(popover.getSnapshot().state.open, false)
    t.mock.timers.tick(1)
    assert.deepEqual(changes, [[true, 'pointer']])
    assert.equal(popover.getSnapshot().state.open, true)
    // A pointer opening does not take focus.
    assert.notEqual(document.activeElement, root.querySelector('input'))
    // Moving from the trigger into the popover keeps it open.
    pointer(trigger, 'pointerleave')
    pointer(root, 'pointerenter')
    t.mock.timers.tick(100)
    assert.equal(popover.getSnapshot().state.open, true)
    pointer(root, 'pointerleave')
    t.mock.timers.tick(49)
    assert.equal(popover.getSnapshot().state.open, true)
    t.mock.timers.tick(1)
    assert.equal(popover.getSnapshot().state.open, false)
    assert.deepEqual(changes.at(-1), [false, 'pointer'])
    // Focus never moved inside, so closing does not move it to the trigger.
    assert.notEqual(document.activeElement, trigger)
    // Leaving before the open delay cancels the opening, and touch does not hover.
    pointer(trigger, 'pointerenter')
    t.mock.timers.tick(50)
    pointer(trigger, 'pointerleave')
    pointer(trigger, 'pointerenter', 'touch')
    t.mock.timers.tick(200)
    assert.equal(popover.getSnapshot().state.open, false)
  } finally { popover.disconnect() }
})

test('Focus inside a hover popover keeps it open and returns to the trigger on close', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { document, trigger, field, popover, pointer } = setup()
  try {
    pointer(trigger, 'pointerenter')
    t.mock.timers.tick(100)
    field.focus()
    pointer(trigger, 'pointerleave')
    t.mock.timers.tick(200)
    assert.equal(popover.getSnapshot().state.open, true)
    // Focus moving within the popover keeps it; focus leaving it starts the grace.
    const other = field.ownerDocument.createElement('button')
    field.parentElement.append(other)
    other.focus()
    t.mock.timers.tick(200)
    assert.equal(popover.getSnapshot().state.open, true)
    field.focus()
    popover.handleEvent('close')
    assert.equal(popover.getSnapshot().state.open, false)
    assert.equal(document.activeElement, trigger)
    pointer(trigger, 'pointerenter')
    t.mock.timers.tick(100)
    field.focus()
    pointer(trigger, 'pointerleave')
    trigger.focus()
    t.mock.timers.tick(49)
    assert.equal(popover.getSnapshot().state.open, true)
    t.mock.timers.tick(1)
    assert.equal(popover.getSnapshot().state.open, false)
  } finally { popover.disconnect() }
})

test('A click opening ignores the pointer leaving, and a press cancels a pending hover opening', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { document, trigger, field, popover, changes, pointer } = setup()
  try {
    pointer(trigger, 'pointerenter')
    trigger.click()
    assert.equal(popover.getSnapshot().state.open, true)
    // The click opening takes focus like any click popover.
    assert.equal(document.activeElement, field)
    t.mock.timers.tick(100)
    pointer(trigger, 'pointerleave')
    t.mock.timers.tick(200)
    assert.equal(popover.getSnapshot().state.open, true)
    assert.equal(changes.length, 1)
  } finally { popover.disconnect() }
})

test('An opening long after the pointer left, or after a refusal, belongs to the owner', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  // Closing after an accepted opening shows that the pointer counts as having opened it.
  for (const [name, closes, answer] of [
    ['at once', true, () => {}],
    ['before the close delay ends', true, ({ pointer, trigger }) => { pointer(trigger, 'pointerleave'); t.mock.timers.tick(49) }],
    ['after the close delay', false, ({ pointer, trigger }) => { pointer(trigger, 'pointerleave'); t.mock.timers.tick(50) }],
    ['after a refusal', false, ({ popover }) => { popover.syncControlledValue(false) }],
  ]) {
    const view = setup({ open: false }), { trigger, popover, changes, pointer } = view
    try {
      pointer(trigger, 'pointerenter')
      t.mock.timers.tick(100)
      assert.deepEqual(changes, [[true, 'pointer']], name)
      answer(view)
      // Refreshing a closed popover is no answer.
      if (name === 'at once') popover.refresh()
      popover.syncControlledValue(true)
      pointer(trigger, 'pointerenter'); pointer(trigger, 'pointerleave')
      t.mock.timers.tick(1000)
      assert.deepEqual(changes.slice(1), closes ? [[false, 'pointer']] : [], name)
    } finally { popover.disconnect() }
  }
})

test('A disconnected hover popover leaves no pending opening', t => {
  t.mock.timers.enable({ apis: ['setTimeout'] })
  const { trigger, popover, changes, pointer } = setup()
  pointer(trigger, 'pointerenter')
  popover.disconnect()
  t.mock.timers.tick(200)
  pointer(trigger, 'pointerenter')
  t.mock.timers.tick(200)
  assert.deepEqual(changes, [])
  assert.throws(() => createPopoverHover({ openDelay: -1 }), RangeError)
  assert.throws(() => setup({ hover: { openDelay: 0, closeDelay: 0 } }), TypeError)
})
