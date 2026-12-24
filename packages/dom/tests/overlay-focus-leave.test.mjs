import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createContextMenu } from '../.verification-dist/context-menu.js'
import { createDialog } from '../.verification-dist/dialog.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createPopover } from '../.verification-dist/popover.js'

/** A native focus move: `focusout` names the next target before the focus lands on it. */
function leave(window, from, to) {
  from.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: to }))
}
const key = (window, target, value, options) => {
  const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true, ...options })
  target.dispatchEvent(event)
  return event
}
const input = (window, target, type) => target.dispatchEvent(new window.MouseEvent(type, { bubbles: true, cancelable: true }))

function page(window) {
  const document = window.document
  document.body.innerHTML = '<button id="trigger">open</button><button id="outside">next</button><section id="surface"><button id="first">a</button><button id="last">b</button></section>'
  const get = (id) => document.getElementById(id)
  return { document, trigger: get('trigger'), outside: get('outside'), surface: get('surface'), first: get('first'), last: get('last') }
}

test('focus leaving asks each family that offers it, and returns no focus', () => {
  for (const create of [createDialog, createDrawer, createPopover]) {
    const window = new Window(), { trigger, outside, surface, first, last } = page(window)
    const requests = []
    const popup = create({ root: surface, trigger, modal: false, closeOnFocusLeave: true, onOpenChangeRequest: (details) => { requests.push(details) } })
    try {
      popup.handleEvent('open'); requests.length = 0
      leave(window, first, last)
      leave(window, first, trigger)
      leave(window, first, null)
      assert.equal(popup.getSnapshot().state.open, true, 'the surface, the trigger and a lost focus do not count')
      leave(window, trigger, outside)
      assert.equal(popup.getSnapshot().state.open, false)
      assert.deepEqual(requests.map(({ open, reason, inputMethod, cancelable }) => [open, reason, inputMethod, cancelable]), [[false, 'focus-leave', 'programmatic', true]])
    } finally { popup.destroy(); window.close() }
  }
})

test('both menus ask to close when focus leaves, and can be told to stay', () => {
  for (const create of [createMenuButton, createContextMenu]) {
    for (const [name, options, accept] of [['default', {}, true], ['cancelled', {}, false], ['turned off', { closeOnFocusLeave: false }, null]]) {
      const window = new Window(), { trigger, outside, surface, first, last } = page(window)
      const requests = []
      const menu = create({ root: surface, list: surface, trigger, position: false, items: [{ id: 'first', parentID: null }], ...options,
        onOpenChangeRequest: (details) => { requests.push([details.open, details.reason]); if (accept === false && !details.open) details.cancel() } })
      try {
        menu.handleEvent('open-popup'); requests.length = 0
        leave(window, first, last)
        leave(window, first, trigger)
        outside.focus()
        leave(window, first, outside)
        assert.equal(menu.getSnapshot().state.open, accept !== true, name)
        assert.equal(window.document.activeElement, outside, `${name}: focus stays where it went`)
        assert.deepEqual(requests, accept === null ? [] : [[false, 'focus-leave']], name)
      } finally { menu.destroy(); window.close() }
    }
  }
})

test('focus leaving is off by default, never closes a modal surface and follows the option', () => {
  const window = new Window(), { trigger, outside, surface, first } = page(window)
  let refuse = false
  const dialog = createDialog({ root: surface, trigger, modal: false, onOpenChangeRequest: (details) => { if (refuse) details.cancel() } })
  const stays = () => { leave(window, first, outside); assert.equal(dialog.getSnapshot().state.open, true) }
  try {
    dialog.handleEvent('open')
    stays()
    dialog.syncDismissal({ closeOnEscape: true, closeOnInteractOutside: true, closeOnFocusLeave: true })
    refuse = true
    stays()
    refuse = false
    dialog.syncBehavior({ modal: true, autoFocus: true, restoreFocus: true })
    stays()
    dialog.syncBehavior({ modal: false, autoFocus: true, restoreFocus: true })
    leave(window, first, outside)
    assert.equal(dialog.getSnapshot().state.open, false)
  } finally { dialog.destroy(); window.close() }
})

test('a pointer press and a move by the library are not focus leaving', () => {
  const window = new Window(), { document, trigger, outside, surface, first } = page(window)
  const popover = createPopover({ root: surface, trigger, closeOnInteractOutside: false, closeOnFocusLeave: true })
  try {
    popover.handleEvent('open')
    for (const release of ['mouseup', 'click', 'pointercancel']) {
      input(window, outside, 'pointerdown')
      leave(window, first, outside)
      input(window, outside, release)
      assert.equal(popover.getSnapshot().state.open, true, release)
    }
    // Tab with nowhere to go in the document.
    key(window, document.body, 'Tab')
    leave(window, first, null)
    assert.equal(popover.getSnapshot().state.open, false)
  } finally { popover.destroy(); window.close() }
})

test('window blur, a removed element and an excluded element close nothing', () => {
  const window = new Window(), { document, trigger, outside, surface, first, last } = page(window)
  const requests = []
  const popover = createPopover({
    root: surface, trigger, closeOnFocusLeave: true, interactOutsideExclusions: [outside],
    onOpenChangeRequest: (details) => { requests.push(details.reason) },
  })
  try {
    popover.handleEvent('open'); requests.length = 0
    window.dispatchEvent(new window.Event('blur'))
    leave(window, first, null)
    last.remove()
    input(window, outside, 'pointerdown')
    leave(window, first, outside)
    input(window, outside, 'click')
    leave(window, first, outside)
    assert.deepEqual(requests, [])
    assert.equal(popover.getSnapshot().state.open, true)
  } finally { popover.destroy(); window.close() }
})

test('the outermost layer that focus left is asked, and its refusal keeps the whole branch', () => {
  const window = new Window(), { document, trigger, outside, surface, first } = page(window)
  const child = document.createElement('section'), inner = document.createElement('button'), opener = document.createElement('button')
  surface.append(opener)
  child.append(inner)
  document.body.append(child)
  let refuse = true
  const asked = []
  const request = (name) => (details) => { if (!details.open) { asked.push([name, details.reason]); if (refuse) details.cancel() } }
  const parent = createPopover({ root: surface, trigger, closeOnFocusLeave: true, onOpenChangeRequest: request('parent') })
  parent.handleEvent('open')
  const nested = createPopover({ root: child, trigger: opener, closeOnFocusLeave: true, onOpenChangeRequest: request('child') })
  nested.handleEvent('open')
  try {
    leave(window, first, inner)
    assert.deepEqual(asked, [], 'a layer opened from the surface is inside it')
    leave(window, inner, outside)
    assert.deepEqual(asked, [['parent', 'focus-leave']])
    assert.deepEqual([parent.getSnapshot().state.open, nested.getSnapshot().state.open], [true, true])
    refuse = false
    asked.length = 0
    leave(window, inner, outside)
    assert.deepEqual(asked, [['parent', 'focus-leave'], ['child', 'ancestor-closed']])
  } finally { nested.destroy(); parent.destroy(); window.close() }
})

test('Tab from the trigger closes its menu even when the browser has nowhere to go', () => {
  for (const [name, options, accept] of [['default', {}, true], ['cancelled', {}, false], ['turned off', { closeOnFocusLeave: false }, null]]) {
    const window = new Window(), { trigger, outside, surface } = page(window)
    const requests = []
    const menu = createMenuButton({ root: surface, list: surface, trigger, position: false, items: [{ id: 'first', parentID: null }], ...options,
      onOpenChangeRequest: (details) => { requests.push([details.open, details.reason, details.inputMethod]); if (accept === false && !details.open) details.cancel() } })
    try {
      trigger.focus()
      menu.handleEvent({ type: 'open-popup', focus: false }); requests.length = 0
      assert.equal(key(window, trigger, 'Tab').defaultPrevented, false, `${name}: the browser still moves the focus`)
      assert.equal(menu.getSnapshot().state.open, accept !== true, name)
      assert.equal(window.document.activeElement, trigger, name)
      leave(window, trigger, outside)
      assert.deepEqual(requests, accept === null ? [] : [[false, 'focus-leave', 'keyboard']], `${name}: one Tab asks once`)
    } finally { menu.destroy(); window.close() }
  }
})

test('Tab out of a surface with nothing behind its trigger closes it, and asks once', () => {
  for (const accept of [true, false]) {
    const window = new Window(), { document, trigger, outside, surface, last } = page(window)
    outside.remove()
    const requests = []
    const popover = createPopover({ root: surface, trigger, position: false, closeOnFocusLeave: true,
      onOpenChangeRequest: (details) => { requests.push(details.reason); if (!accept && !details.open) details.cancel() } })
    try {
      popover.handleEvent('open'); requests.length = 0
      last.focus()
      assert.equal(key(window, last, 'Tab').defaultPrevented, false)
      assert.equal(popover.getSnapshot().state.open, !accept)
      leave(window, last, null)
      assert.deepEqual(requests, ['focus-leave'])
      // The next Tab is a new request.
      if (!accept) key(window, last, 'Tab')
      assert.equal(requests.length, accept ? 1 : 2)
      assert.notEqual(document.activeElement, trigger)
    } finally { popover.destroy(); window.close() }
  }
})

test('a controlled close in the middle of a focus move does not take the focus back', async () => {
  const window = new Window(), { document, trigger, outside, surface } = page(window)
  const popover = createPopover({ root: surface, trigger, position: false, autoFocus: false, closeOnFocusLeave: true, open: true })
  try {
    trigger.focus()
    // While a native `focusout` runs, the document names no focused element.
    trigger.blur()
    // The owner answers between two listeners of that event.
    document.addEventListener('focusout', () => { popover.syncControlledValue(false) })
    leave(window, trigger, outside)
    assert.equal(popover.getSnapshot().state.open, false)
    assert.equal(document.activeElement === trigger, false)
    popover.syncControlledValue(true)
    popover.syncControlledValue(false)
    assert.equal(document.activeElement === trigger, true, 'any later close returns the focus')
  } finally { popover.destroy(); window.close() }
})

test('Tab moves on from an element outside the Tab order with nothing tabbable beyond it', () => {
  const window = new Window(), { document, trigger, outside, surface, first, last } = page(window)
  first.tabIndex = -1
  last.tabIndex = -1
  const middle = document.createElement('button')
  surface.insertBefore(middle, last)
  const popover = createPopover({ root: surface, trigger, position: false })
  try {
    popover.handleEvent('open')
    first.focus()
    assert.equal(key(window, first, 'Tab').defaultPrevented, false, 'a tabbable element is still ahead')
    last.focus()
    assert.equal(key(window, last, 'Tab').defaultPrevented, true)
    assert.equal(document.activeElement, outside)
    popover.handleEvent('open')
    first.focus()
    assert.equal(key(window, first, 'Tab', { shiftKey: true }).defaultPrevented, true)
    assert.equal(document.activeElement, trigger)
  } finally { popover.destroy(); window.close() }
})

test('Tab moves on from a non-modal popover in the reading order of the page', () => {
  for (const closeOnFocusLeave of [false, true]) {
    const window = new Window(), { document, trigger, outside, surface, first, last } = page(window)
    const reasons = []
    // Without layout the positioned surface would stay invisible, and nothing in it could take focus.
    const popover = createPopover({ root: surface, trigger, position: false, closeOnFocusLeave, onOpenChangeRequest: (details) => { reasons.push(details.reason) } })
    try {
      popover.handleEvent('open'); reasons.length = 0
      first.focus()
      assert.equal(key(window, first, 'Tab').defaultPrevented, false, 'inside the surface the browser moves')
      last.focus()
      assert.equal(key(window, last, 'Tab').defaultPrevented, true)
      assert.equal(document.activeElement, outside)
      assert.equal(popover.getSnapshot().state.open, !closeOnFocusLeave)
      assert.deepEqual(reasons, closeOnFocusLeave ? ['focus-leave'] : [])
      popover.handleEvent('open'); reasons.length = 0
      first.focus()
      key(window, first, 'Tab', { shiftKey: true })
      assert.equal(document.activeElement, trigger)
      assert.equal(popover.getSnapshot().state.open, !closeOnFocusLeave, 'moving on counts although it reaches the trigger')
    } finally { popover.destroy(); window.close() }
  }
})
