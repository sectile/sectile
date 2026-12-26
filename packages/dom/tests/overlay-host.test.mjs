import assert from 'node:assert/strict'
import test from 'node:test'
import { createContextMenu } from '../.verification-dist/context-menu.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { Window } from 'happy-dom'
import { createDialog } from '../.verification-dist/dialog.js'
import { createAlertDialog } from '../.verification-dist/alert-dialog.js'
import { createDrawer } from '../.verification-dist/drawer.js'
import { createPopover } from '../.verification-dist/popover.js'
import { createTooltip } from '../.verification-dist/tooltip.js'

const order = (element) => element.style.getPropertyValue('--sectile-layer-order')
const press = (window, target) => target.dispatchEvent(new window.PointerEvent('pointerdown', { bubbles: true, cancelable: true }))

function elements(document, ...names) {
  return names.map((name) => {
    const element = document.createElement(name)
    document.body.append(element)
    return element
  })
}

test('the host publishes placement and paint order on the surface and its backdrop', () => {
  const window = new Window(), document = window.document
  const [lower, backdrop, upper, upperBackdrop] = elements(document, 'section', 'div', 'section', 'div')
  const first = createDialog({ root: lower, overlay: backdrop, defaultOpen: true })
  const second = createDialog({ root: upper, overlay: upperBackdrop, defaultOpen: true, retainExit: true })
  let generation
  second.subscribeLayerPresentation((snapshot) => { generation = snapshot.generation })
  try {
    assert.deepEqual([lower, backdrop, upper, upperBackdrop].map((element) => element.getAttribute('data-placement')), ['free', 'free', 'free', 'free'])
    assert.deepEqual([order(lower), order(backdrop)], [order(lower), order(lower)])
    assert.ok(Number(order(upper)) > Number(order(lower)))
    assert.equal(order(upperBackdrop), order(upper))
    const before = order(upper)
    first.handleEvent('close')
    assert.deepEqual([order(lower), order(backdrop)], ['', ''], 'a released layer carries no order')
    assert.ok(Number(order(upper)) < Number(before), 'the order follows the stack')
    second.handleEvent('close')
    assert.equal(order(upper), '0', 'a retained exit keeps its order')
    second.completeLayerExit(generation)
    assert.deepEqual([order(upper), order(upperBackdrop)], ['', ''])
  } finally { first.destroy(); second.destroy() }
  assert.equal(upper.hasAttribute('data-placement'), false)
  assert.equal(upperBackdrop.hasAttribute('data-placement'), false)
  window.close()
})

test('a popup menu keeps a retained exit and takes new dismissal options', () => {
  for (const create of [createMenuButton, createContextMenu]) {
    const window = new Window(), [trigger, surface, list] = elements(window.document, 'button', 'div', 'div')
    surface.append(list)
    const menu = create({ root: surface, list, trigger, position: false, retainExit: true, items: [{ id: 'first', parentID: null }] })
    let generation
    try {
      menu.handleEvent('open-popup')
      menu.subscribeLayerPresentation((snapshot) => { generation = snapshot.generation })
      assert.equal(menu.syncDismissal({ closeOnEscape: false, closeOnInteractOutside: true, closeOnFocusLeave: true }).ok, true)
      const escape = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
      list.dispatchEvent(escape)
      assert.equal(menu.getSnapshot().state.open, true, 'Escape no longer closes')
      menu.handleEvent('close-popup')
      assert.equal(order(surface), '0', 'a retained exit keeps its order')
      assert.equal(menu.completeLayerExit(generation).ok, true)
      assert.equal(order(surface), '')
    } finally { menu.destroy(); window.close() }
  }
})

test('each popup family names its placement', () => {
  for (const [create, placement] of [[createDialog, 'free'], [createAlertDialog, 'free'], [createDrawer, 'edge'], [createPopover, 'anchored'], [createTooltip, 'anchored']]) {
    const window = new Window(), [root] = elements(window.document, 'section')
    const popup = create({ root })
    try { assert.equal(root.getAttribute('data-placement'), placement) }
    finally { popup.destroy(); window.close() }
  }
})

test('focus returns only to a usable target and never takes focus that already moved', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const [trigger, target, other, root] = elements(document, 'button', 'button', 'button', 'section')
    const input = document.createElement('input')
    root.append(input)
    const popup = create({ root, trigger, restoreFocusTarget: target, autoFocus: true, modal: create === createAlertDialog, trapFocus: false })
    const options = []
    const focus = trigger.focus.bind(trigger)
    trigger.focus = (value) => { options.push(value); focus(value) }
    const reopen = () => { popup.handleEvent('open'); input.focus(); assert.equal(document.activeElement, input) }
    try {
      for (const attribute of ['disabled', 'hidden', 'inert']) {
        target.setAttribute(attribute, '')
        reopen(); popup.handleEvent('close')
        assert.equal(document.activeElement, trigger, attribute)
        target.removeAttribute(attribute)
      }
      assert.deepEqual(options.at(-1), { preventScroll: true })
      reopen(); popup.handleEvent('close')
      assert.equal(document.activeElement, target)
      if (create !== createAlertDialog) {
        reopen(); other.focus(); popup.handleEvent('close')
        assert.equal(document.activeElement, other, 'focus the user moved stays')
      }
      target.remove()
      reopen(); popup.handleEvent('close')
      assert.equal(document.activeElement, trigger)
    } finally { popup.destroy(); window.close() }
  }
})

test('an outside press is reported before the close and a prevented one changes nothing', () => {
  for (const create of [createDialog, createDrawer, createPopover]) {
    const window = new Window(), document = window.document
    const [root, outside] = elements(document, 'section', 'button')
    const log = []
    let prevent = true
    const popup = create({
      root, defaultOpen: true,
      onOpenChangeRequest: (details) => {
        log.push(`request:${details.reason}:${details.event?.target === outside}`)
        if (prevent) details.cancel()
      },
      onOpenChange: (open, details) => { log.push(`change:${open}:${details.reason}:${details.inputMethod}`) },
    })
    try {
      press(window, outside)
      assert.deepEqual(log, ['request:interact-outside:true'])
      assert.equal(popup.getSnapshot().state.open, true)
      prevent = false
      press(window, outside)
      assert.deepEqual(log, ['request:interact-outside:true', 'request:interact-outside:true', 'change:false:interact-outside:pointer'])
    } finally { popup.destroy(); window.close() }
  }
})

test('the opener decides the logical parent of a later layer', () => {
  const window = new Window(), document = window.document
  const [outer, inner] = elements(document, 'section', 'section')
  const opener = document.createElement('button')
  outer.append(opener)
  const reasons = []
  const parent = createDialog({ root: outer, defaultOpen: true })
  const child = createPopover({ root: inner, trigger: opener, position: false, onOpenChange: (open, details) => { if (!open) reasons.push(details.reason) } })
  try {
    child.handleEvent('open')
    assert.ok(child.getLayerOrder() > parent.getLayerOrder())
    parent.handleEvent('close')
    assert.deepEqual(reasons, ['ancestor-closed'])
    assert.equal(child.getLayerOrder(), null)
  } finally { child.destroy(); parent.destroy(); window.close() }
})

test('a request can refuse a user change but not an owner or ancestor close', () => {
  const window = new Window(), document = window.document
  const [trigger, root, child] = elements(document, 'button', 'section', 'section')
  const opener = document.createElement('button')
  root.append(opener)
  const requests = [], changes = []
  let refuse = false
  const popup = createPopover({
    root, trigger,
    onOpenChangeRequest: (details) => {
      requests.push([details.open, details.reason, details.cancelable, details.trigger === trigger])
      if (refuse) details.cancel()
    },
    onOpenChange: (open) => { changes.push(open) },
  })
  const nested = createPopover({
    root: child, trigger: opener,
    onOpenChangeRequest: (details) => { requests.push([details.open, details.reason, details.cancelable, false]); details.cancel() },
  })
  try {
    refuse = true
    trigger.click()
    assert.deepEqual([popup.getSnapshot().state.open, changes], [false, []])
    refuse = false
    trigger.click()
    refuse = true
    trigger.click()
    const escape = new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })
    root.dispatchEvent(escape)
    assert.equal(escape.defaultPrevented, true, 'a refused Escape is still consumed')
    assert.equal(popup.getSnapshot().state.open, true)
    assert.deepEqual(requests, [[true, undefined, true, true], [true, undefined, true, true], [false, 'trigger', true, true], [false, 'escape', true, false]])

    requests.length = 0
    refuse = false
    assert.equal(nested.handleEvent('open'), false, 'a refused opening changes nothing')
    requests.length = 0
    assert.equal(popup.handleEvent('open'), true)
    assert.deepEqual(requests, [], 'a state already held is not requested')
    refuse = true
    assert.equal(popup.handleEvent('close'), true)
    assert.deepEqual(requests, [[false, 'programmatic', false, false]])
    assert.equal(popup.getSnapshot().state.open, false)

    popup.syncDisabled(true)
    requests.length = 0
    trigger.click()
    assert.deepEqual(requests, [], 'a disabled popup makes no request')
  } finally { nested.destroy(); popup.destroy(); window.close() }
})

test('an event that names the open state asks like any other, and the focus follows only an accepted change', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover]) {
    const window = new Window(), [trigger, root] = elements(window.document, 'button', 'section')
    const told = [], ways = { onInitialFocus: () => { told.push('focus') }, onFocusRestore: () => { told.push('return') }, onOpenChange: (open) => { told.push(open) } }
    let refuse = true
    const popup = create({ root, trigger, ...ways, onOpenChangeRequest: (details) => { told.push(['asks', details.open, details.reason]); if (refuse) details.cancel() } })
    const owned = create({ root: elements(window.document, 'section')[0], open: false, ...ways })
    const after = (action) => { told.length = 0; action(); return told.slice() }
    try {
      assert.deepEqual(after(() => { popup.handleEvent({ type: 'set-open', open: true }) }), [['asks', true, undefined]], create.name)
      refuse = false
      assert.deepEqual(after(() => { popup.handleEvent({ type: 'set-open', open: true }) }), [['asks', true, undefined], true, 'focus'])
      assert.deepEqual(after(() => { popup.handleEvent({ type: 'set-open', open: true }) }), [], 'a state already held is not requested')
      assert.deepEqual(after(() => { popup.handleEvent({ type: 'set-open', open: false, reason: 'focus-leave' }) }), [['asks', false, 'focus-leave'], false], 'focus that left stays there')
      assert.deepEqual(after(() => { owned.handleEvent('open') }), [true], 'an owner that keeps the popup closed keeps its focus')
      assert.deepEqual(after(() => { owned.syncControlledValue(true) }), ['focus'])
      assert.deepEqual(after(() => { owned.syncControlledValue(false) }), ['return'])
    } finally { popup.destroy(); owned.destroy(); window.close() }
  }
})

test('a trigger says that nothing is open once its popup has gone', () => {
  for (const authored of [null, 'false']) {
    const window = new Window(), [trigger, root] = elements(window.document, 'button', 'section')
    if (authored !== null) trigger.setAttribute('aria-expanded', authored)
    const popup = createPopover({ root, trigger, defaultOpen: true })
    assert.equal(trigger.getAttribute('aria-expanded'), 'true')
    popup.destroy()
    assert.equal(trigger.getAttribute('aria-expanded'), authored)
    window.close()
  }
})

test('a tooltip lets Escape and a press beside it through to the popup below', () => {
  const window = new Window(), document = window.document
  const [trigger, root, tip, outside] = elements(document, 'button', 'section', 'div', 'div')
  const described = document.createElement('button')
  root.append(described)
  const popup = createPopover({ root, trigger })
  const tooltip = createTooltip({ root: tip, trigger: described, closeOnEscape: false })
  const escape = () => { root.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true })) }
  const open = () => [popup.getSnapshot().state.open, tooltip.getSnapshot().state.open]
  try {
    for (const close of [escape, () => { press(window, outside) }]) {
      popup.handleEvent('open'); tooltip.handleEvent('open')
      press(window, tip)
      assert.deepEqual(open(), [true, true], 'the tooltip itself is not outside')
      close()
      assert.deepEqual(open(), [false, false])
    }
    tooltip.syncDismissal({ closeOnEscape: true })
    popup.handleEvent('open'); tooltip.handleEvent('open')
    escape()
    assert.deepEqual(open(), [true, false], 'a tooltip that takes Escape closes first')
  } finally { tooltip.destroy(); popup.destroy(); window.close() }
})

test('a controlled popup that was hidden with its ancestor opens again once its owner has closed it', () => {
  const window = new Window(), [outer, inner] = elements(window.document, 'section', 'section')
  const opener = window.document.createElement('button')
  outer.append(opener)
  const parent = createDialog({ root: outer, defaultOpen: true })
  const child = createPopover({ root: inner, trigger: opener, open: true })
  try {
    parent.handleEvent('close')
    child.refresh()
    assert.deepEqual([child.getActive(), inner.hidden], [false, true], 'the owner still holds it open')
    child.syncControlledValue(false)
    parent.handleEvent('open')
    child.syncControlledValue(true)
    assert.deepEqual([child.getActive(), inner.hidden, child.getLayerOrder()], [true, false, 1])
  } finally { child.destroy(); parent.destroy(); window.close() }
})

test('a closed ancestor asks its descendant without letting it refuse', () => {
  const window = new Window(), document = window.document
  const [outer, inner] = elements(document, 'section', 'section')
  const opener = document.createElement('button')
  outer.append(opener)
  const asked = []
  const parent = createDialog({ root: outer, defaultOpen: true })
  const child = createPopover({ root: inner, trigger: opener, onOpenChangeRequest: (details) => { asked.push([details.reason, details.cancelable]); details.cancel() } })
  try {
    child.handleEvent('open', { reason: 'programmatic' })
    asked.length = 0
    assert.equal(child.getSnapshot().state.open, false, 'the opening above was refused')
  } finally { child.destroy() }
  const nested = createPopover({ root: inner, trigger: opener, defaultOpen: true, onOpenChangeRequest: (details) => { asked.push([details.reason, details.cancelable]); details.cancel() } })
  try {
    parent.handleEvent('close')
    assert.deepEqual(asked, [['ancestor-closed', false]])
    assert.equal(nested.getSnapshot().state.open, false)
  } finally { nested.destroy(); parent.destroy(); window.close() }
})

test('a handler that releases the popup ends the request', () => {
  const window = new Window(), document = window.document
  const [root] = elements(document, 'section')
  const popup = createDialog({ root, onOpenChangeRequest: () => { popup.disconnect() } })
  try {
    assert.equal(popup.handleEvent('open'), false)
    assert.equal(popup.getSnapshot().state.open, false)
  } finally { popup.destroy(); window.close() }
})

test('open and close churn ends with no listener, guard, attribute or layer left', () => {
  for (const create of [createDialog, createAlertDialog, createDrawer, createPopover, createTooltip]) {
    const window = new Window(), document = window.document
    const [trigger, root, background] = elements(document, 'button', 'section', 'div')
    let listeners = 0
    for (const node of [document, trigger, root]) {
      const add = node.addEventListener.bind(node), remove = node.removeEventListener.bind(node)
      const held = new Map()
      node.addEventListener = (type, listener, capture) => {
        const key = `${type}:${capture === true}`
        if (!held.has(key)) held.set(key, new Set())
        if (!held.get(key).has(listener)) { held.get(key).add(listener); listeners++ }
        add(type, listener, capture)
      }
      node.removeEventListener = (type, listener, capture) => {
        if (held.get(`${type}:${capture === true}`)?.delete(listener)) listeners--
        remove(type, listener, capture)
      }
    }
    const popup = create({ root, trigger })
    for (let cycle = 0; cycle < 20; cycle++) { popup.handleEvent('open'); popup.handleEvent('close') }
    popup.handleEvent('open')
    popup.destroy()
    assert.equal(listeners, 0, create.name)
    assert.equal(popup.getLayerOrder(), null)
    assert.equal(document.querySelectorAll('[data-sectile-focus-guard]').length, 0)
    assert.equal(order(root), '')
    assert.equal(root.hasAttribute('data-placement'), false)
    assert.equal(background.hasAttribute('inert'), false)
    window.close()
  }
})
