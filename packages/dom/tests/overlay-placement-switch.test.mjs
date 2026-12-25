import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createContextMenu } from '../.verification-dist/context-menu.js'
import { createDialog } from '../.verification-dist/dialog.js'
import { createMenuButton } from '../.verification-dist/menu-button.js'
import { edgePlacement, swipeToDismiss } from '../.verification-dist/placement.js'
import { createPopover, createPopoverHover } from '../.verification-dist/popover.js'
import { createSelect } from '../.verification-dist/select.js'
import { createTimePickerPopup } from '../.verification-dist/temporal/time-picker.js'

const flush = () => new Promise((resolve) => { queueMicrotask(resolve) })
const isolated = (element) => element.hasAttribute('inert') || element.getAttribute('aria-hidden') === 'true'
// A failed `assert.equal` would print whole elements.
const assertFocus = (document, element, message = 'focus') => { assert.ok(document.activeElement === element, `${message}: ${document.activeElement?.outerHTML}`) }
const guards =(document) => document.querySelectorAll('[data-sectile-focus-guard]').length

function setup() {
  const window = new Window(), { document } = window
  const add = (name, parent = document.body) => {
    const element = document.createElement(name)
    parent.append(element)
    return element
  }
  const trigger = add('button'), root = add('section'), page = add('main')
  return { window, document, add, trigger, root, page, input: add('input', root) }
}

function pointer(window, target, type, y, timeStamp) {
  const event = new window.PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, isPrimary: true, button: 0, buttons: type === 'pointerup' ? 0 : 1, pointerType: 'touch', clientX: 0, clientY: y })
  Object.defineProperty(event, 'timeStamp', { value: timeStamp })
  target.dispatchEvent(event)
  return event
}

function key(window, target, name) {
  target.dispatchEvent(new window.KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }))
}

test('an open popover becomes a modal sheet and returns without closing or moving focus', () => {
  for (const trapFocus of [undefined, false]) {
    const { window, document, trigger, root, page, input } = setup()
    const log = []
    const popover = createPopover({
      root, trigger, position: false, defaultOpen: true, ...(trapFocus === undefined ? {} : { trapFocus }),
      onOpenChangeRequest: () => { log.push('request') }, onOpenChange: () => { log.push('change') },
      onInitialFocus: () => { log.push('initial') }, onFocusRestore: () => { log.push('restore') },
    })
    try {
      input.value = 'draft text'
      input.focus()
      input.setSelectionRange(2, 5)
      log.length = 0
      const parent = root.parentNode, order = popover.getLayerOrder()
      assert.equal(popover.syncPlacement(edgePlacement()).ok, true)
      assert.equal(root.getAttribute('data-placement'), 'edge')
      assert.equal(root.getAttribute('data-side'), 'bottom')
      assert.equal(root.getAttribute('aria-modal'), 'true')
      assert.equal(isolated(page), true)
      assert.equal(document.body.style.overflow, 'hidden')
      assert.equal(guards(document), trapFocus === false ? 0 : 2)
      assert.equal(popover.syncPlacement(edgePlacement({ side: 'left' })).ok, true)
      assert.equal(root.getAttribute('data-side'), 'left')
      assert.equal(popover.syncPlacement(null).ok, true)
      assert.equal(root.getAttribute('data-placement'), 'anchored')
      assert.equal(root.hasAttribute('data-side'), false)
      assert.equal(root.getAttribute('aria-modal'), 'false')
      assert.equal(isolated(page), false)
      assert.equal(document.body.style.overflow, '')
      assert.equal(guards(document), 0)
      assertFocus(document,input)
      assert.deepEqual([input.value, input.selectionStart, input.selectionEnd], ['draft text', 2, 5])
      assert.ok(root.parentNode === parent)
      assert.equal(popover.getLayerOrder(), order)
      assert.equal(popover.getSnapshot().state.open, true)
      assert.deepEqual(log, [])
    } finally { popover.destroy(); window.close() }
  }
})

test('a non-modal edge keeps the page and the focus outside as they are', () => {
  const { window, document, trigger, root, page } = setup()
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true })
  try {
    trigger.focus()
    assert.equal(popover.syncPlacement(edgePlacement({ side: 'right' }), { modal: false }).ok, true)
    assertFocus(document,trigger)
    assert.equal(isolated(page), false)
    assert.equal(popover.syncPlacement(edgePlacement({ side: 'right' }), { modal: true }).ok, true)
    assert.equal(isolated(page), true)
    assert.ok(root.contains(document.activeElement))
  } finally { popover.destroy(); window.close() }
})

test('focus that has to move inside goes to initialFocus, then an item, then the surface', () => {
  const { window, document, add, trigger, root, input } = setup()
  const last = add('button', root)
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true, initialFocus: last })
  try {
    trigger.focus()
    popover.syncPlacement(edgePlacement())
    assertFocus(document,last)
    popover.syncPlacement(null)
    popover.syncBehavior({ modal: false, autoFocus: false, restoreFocus: true })
    trigger.focus()
    popover.syncPlacement(edgePlacement())
    assertFocus(document,input)
    popover.syncPlacement(null)
    input.remove(); last.remove()
    trigger.focus()
    popover.syncPlacement(edgePlacement())
    assertFocus(document,root)
    popover.destroy()
    assert.equal(root.hasAttribute('tabindex'), false)
  } finally { popover.destroy(); window.close() }
})

test('a refused change keeps the current placement', () => {
  const { window, trigger, root, page } = setup()
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true })
  const refuse = (placement, code, options) => {
    const result = popover.syncPlacement(placement, options)
    assert.deepEqual([result.ok, result.error?.code], [false, code])
    assert.equal(root.getAttribute('data-placement'), 'edge')
    assert.equal(isolated(page), true)
  }
  try {
    assert.equal(popover.syncPlacement(null).ok, true, 'there is nothing to return from')
    popover.syncPlacement(edgePlacement())
    refuse(edgePlacement({ side: 'middle' }), 'dom.placement-invalid')
    refuse(edgePlacement(), 'dom.placement-invalid', { modal: 'yes' })
    refuse({}, 'dom.placement-invalid')
    refuse(undefined, 'dom.placement-invalid')
    refuse(edgePlacement({ swipe: swipeToDismiss({ threshold: -1 }) }), 'invalid-swipe-threshold')
    refuse(edgePlacement({ swipe: swipeToDismiss({ velocityThreshold: Number.NaN }) }), 'invalid-swipe-velocity-threshold')
  } finally { popover.destroy() }
  assert.equal(popover.syncPlacement?.(edgePlacement())?.ok ?? false, false)

  const bare = createPopover({ root, defaultOpen: true })
  try {
    assert.equal(bare.syncPlacement(edgePlacement()).ok, true)
    assert.equal(bare.syncPlacement(null).error?.code, 'dom.placement-anchor-missing')
    assert.equal(root.getAttribute('data-placement'), 'edge')
  } finally { bare.destroy() }

  const hover = createPopover({ root, trigger, position: false, hover: createPopoverHover() })
  try { assert.equal(hover.syncPlacement(edgePlacement()).error?.code, 'dom.placement-unsupported') }
  finally { hover.destroy(); window.close() }
})

test('a backdrop and a handle register and leave while open', () => {
  const { window, add, trigger, root } = setup()
  const backdrop = add('div'), handle = add('div', root)
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true })
  const sheet = edgePlacement({ swipe: swipeToDismiss() })
  try {
    popover.syncPlacement(sheet)
    assert.equal(isolated(backdrop), true)
    popover.syncPlacement(sheet, { backdrop, handle })
    assert.equal(isolated(backdrop), false)
    assert.equal(backdrop.getAttribute('data-placement'), 'edge')
    assert.equal(backdrop.getAttribute('data-side'), 'bottom')
    assert.equal(backdrop.style.getPropertyValue('--sectile-layer-order'), root.style.getPropertyValue('--sectile-layer-order'))
    pointer(window, handle, 'pointerdown', 0, 0)
    pointer(window, handle, 'pointermove', 40, 100)
    assert.equal(backdrop.getAttribute('data-swipe'), 'move')
    popover.syncPlacement(sheet, { handle })
    assert.equal(isolated(backdrop), true)
    for (const name of ['data-placement', 'data-side', 'data-swipe']) assert.equal(backdrop.hasAttribute(name), false, name)
    assert.equal(backdrop.style.getPropertyValue('--sectile-layer-order'), '')
    assert.equal(root.hasAttribute('data-swipe'), false, 'the active swipe is cancelled')
    pointer(window, handle, 'pointerup', 200, 200)
    assert.equal(popover.getSnapshot().state.open, true)
  } finally { popover.destroy(); window.close() }
})

test('parts that register before the surface shows leave the focus request waiting', () => {
  const { window, document, add, trigger, root, input } = setup()
  const backdrop = add('div'), handle = add('div', root)
  const popover = createPopover({ root, trigger, position: false, manageVisibility: false, autoFocus: false })
  try {
    trigger.focus()
    root.hidden = true
    popover.syncPlacement(edgePlacement())
    popover.handleEvent('open')
    popover.syncPlacement(edgePlacement(), { backdrop, handle })
    root.hidden = false
    popover.refresh()
    assertFocus(document, input)
  } finally { popover.destroy(); window.close() }
})

test('focus on a part that goes with the sheet stays in the overlay', () => {
  const { window, document, add, trigger, root, input } = setup()
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true })
  const close = add('button', root)
  try {
    popover.syncPlacement(edgePlacement())
    close.focus()
    popover.syncPlacement(null)
    assertFocus(document, close)
    close.remove()
    popover.syncPlacement(null)
    assertFocus(document, input)
    // Focus that moved on by itself is left alone.
    trigger.focus()
    popover.syncPlacement(null)
    assertFocus(document, trigger)
  } finally { popover.destroy(); window.close() }
})

test('a swipe asks to close and a refusal keeps the sheet', () => {
  const { window, trigger, root } = setup()
  const log = []
  let refuse = true
  const popover = createPopover({
    root, trigger, position: false, defaultOpen: true,
    onOpenChangeRequest: (details) => { log.push(`${details.reason}:${details.inputMethod}`); if (refuse) details.cancel() },
  })
  const swipe = () => {
    pointer(window, root, 'pointerdown', 0, 0)
    pointer(window, root, 'pointermove', 100, 300)
    pointer(window, root, 'pointerup', 120, 400)
  }
  try {
    popover.syncPlacement(edgePlacement())
    swipe()
    assert.deepEqual(log, [], 'an edge without swipe does not close')
    popover.syncPlacement(edgePlacement({ swipe: swipeToDismiss() }))
    swipe()
    assert.deepEqual(log, ['swipe:pointer'])
    assert.equal(popover.getSnapshot().state.open, true)
    refuse = false
    swipe()
    assert.equal(popover.getSnapshot().state.open, false)
  } finally { popover.destroy(); window.close() }
})

test('an exit finishes where it started and the last change applies to the next opening', () => {
  const { window, trigger, root, page } = setup()
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true, retainExit: true })
  const generation = () => {
    let value
    popover.subscribeLayerPresentation((snapshot) => { value = snapshot.generation }).value?.()
    return value
  }
  try {
    let current = generation()
    popover.handleEvent('close')
    assert.equal(popover.syncPlacement(edgePlacement({ side: 'top' })).ok, true)
    assert.equal(popover.syncPlacement(edgePlacement({ side: 'left' })).ok, true)
    assert.equal(root.getAttribute('data-placement'), 'anchored')
    popover.completeLayerExit(current)
    assert.equal(root.getAttribute('data-placement'), 'edge')
    assert.equal(root.getAttribute('data-side'), 'left')
    popover.handleEvent('open')
    assert.equal(isolated(page), true)
    popover.handleEvent('close')
    popover.syncPlacement(null)
    assert.equal(root.getAttribute('data-placement'), 'edge')
    popover.handleEvent('open')
    assert.equal(root.getAttribute('data-placement'), 'anchored', 'an opening that ends the exit takes the change')
    assert.equal(isolated(page), false)
    assert.equal(popover.getLayerOrder(), 0)
  } finally { popover.destroy(); window.close() }
})

test('a modal dialog keeps its own modality across an edge placement', () => {
  const { window, document, add, trigger, root, page } = setup()
  const overlay = add('div')
  const dialog = createDialog({ root, trigger, overlay, defaultOpen: true })
  try {
    dialog.syncPlacement(edgePlacement(), { modal: false })
    assert.equal(isolated(page), false)
    assert.equal(root.getAttribute('aria-modal'), 'false')
    assert.equal(overlay.getAttribute('data-placement'), 'edge')
    dialog.syncBehavior({ modal: true, autoFocus: true, restoreFocus: true })
    assert.equal(isolated(page), false, 'the placement decides while it lasts')
    dialog.syncPlacement(null)
    assert.equal(isolated(page), true)
    assert.equal(root.getAttribute('aria-modal'), 'true')
    assert.equal(overlay.getAttribute('data-placement'), 'free')
    assert.equal(guards(document), 2)
  } finally { dialog.destroy(); window.close() }
})

test('a child popover stays open while its parent changes', () => {
  const { window, add, trigger, root, page } = setup()
  const opener = add('button', root), surface = add('section')
  const parent = createPopover({ root, trigger, position: false, defaultOpen: true })
  const child = createPopover({ root: surface, trigger: opener, position: false, defaultOpen: true })
  try {
    parent.syncPlacement(edgePlacement())
    assert.equal(child.getSnapshot().state.open, true)
    assert.ok(child.getLayerOrder() > parent.getLayerOrder())
    assert.deepEqual([isolated(surface), isolated(page)], [false, true])
    parent.syncPlacement(null)
    assert.equal(child.getSnapshot().state.open, true)
  } finally { child.destroy(); parent.destroy(); window.close() }
})

const choices = {
  select({ root, trigger, list, items, ...options }) {
    const connection = createSelect({ root: trigger, trigger, popup: root, list, items: ['a', 'b'], defaultValue: 'b', position: false, ...options })
    connection.setItemAttributes(items[0], 'a'); connection.setItemAttributes(items[1], 'b')
    return { connection, open: 'open' }
  },
  cascade({ root, trigger, list, items, ...options }) {
    const connection = createCascadeSelect({ root: trigger, trigger, popup: root, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }], defaultValue: 'b', position: false, ...options })
    connection.setColumnAttributes(list)
    connection.setItemAttributes(items[0], 'a'); connection.setItemAttributes(items[1], 'b')
    return { connection, open: 'open' }
  },
}

function choiceElements() {
  const context = setup()
  context.input.remove()
  const list = context.add('div', context.root)
  return { ...context, list, items: [context.add('div', list), context.add('div', list)] }
}

test('a select sheet is modal, takes the current item and returns focus to the trigger', async () => {
  for (const [name, create] of Object.entries(choices)) {
    const { window, document, root, trigger, page, list, items } = choiceElements()
    const { connection, open } = create({ root, trigger, list, items })
    try {
      connection.handleEvent(open)
      await flush()
      trigger.focus()
      assert.equal(connection.syncPlacement(edgePlacement()).ok, true)
      assertFocus(document,items[1], name)
      assert.equal(isolated(page), true)
      assert.equal(guards(document), 2)
      connection.syncPlacement(null)
      assert.equal(isolated(page), false, `${name} is non-modal again`)
      assert.equal(guards(document), 0)
      assert.equal(root.getAttribute('data-placement'), 'anchored')
      connection.syncPlacement(edgePlacement())
      key(window, items[1], 'Escape')
      assert.equal(connection.getSnapshot().state.open, false)
      assertFocus(document,trigger)
      connection.handleEvent(open)
      await flush()
      assert.equal(isolated(page), true)
      assertFocus(document,items[1])
      key(window, items[1], 'Enter')
      assert.equal(connection.getSnapshot().state.open, false)
      assertFocus(document,trigger)
      assert.equal(isolated(page), false)
    } finally { connection.destroy(); window.close() }
  }
})

test('a focused item is the start of the next key when nothing is highlighted', async () => {
  for (const [name, create] of Object.entries(choices)) {
    const { window, document, root, trigger, list, items } = choiceElements()
    const { connection } = create({ root, trigger, list, items, defaultValue: null, defaultHighlightedValue: null, defaultOpen: true })
    try {
      trigger.focus()
      connection.syncPlacement(edgePlacement())
      assertFocus(document,items[0], name)
      key(window, items[0], 'ArrowDown')
      await flush()
      assertFocus(document,items[1], name)
    } finally { connection.destroy(); window.close() }
  }
})

test('a menu sheet takes the current item and returns focus to the trigger', () => {
  for (const create of [createMenuButton, createContextMenu]) {
    const { window, document, root, trigger, page, list, items } = choiceElements()
    const menu = create({ root, list, trigger, position: false, items: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }] })
    menu.setItemAttributes(items[0], 'a'); menu.setItemAttributes(items[1], 'b')
    try {
      menu.handleEvent('open-popup')
      menu.handleEvent('last')
      trigger.focus()
      menu.syncPlacement(edgePlacement())
      assertFocus(document,items[1])
      assert.equal(isolated(page), true)
      menu.syncPlacement(null)
      assert.equal(isolated(page), false)
      menu.syncPlacement(edgePlacement())
      key(window, items[1], 'Escape')
      assert.equal(menu.getSnapshot().state.open, false)
      assertFocus(document,trigger)
      menu.handleEvent({ type: 'open-popup', focus: false })
      assertFocus(document,items[0], 'a modal sheet takes focus from a pointer opening too')
      key(window, items[0], 'Enter')
      assert.equal(menu.getSnapshot().state.open, false)
      assertFocus(document,trigger)
    } finally { menu.destroy(); window.close() }
  }
})

test('a time picker sheet takes its first enabled column', () => {
  const { window, document, add, root, trigger, page } = setup()
  const column = add('div', root)
  column.setAttribute('role', 'listbox'); column.tabIndex = 0
  const popup = createTimePickerPopup({ root, trigger, position: false, defaultOpen: true })
  try {
    trigger.focus()
    popup.syncPlacement(edgePlacement())
    assertFocus(document,column)
    assert.equal(isolated(page), true)
    assert.equal(guards(document), 2)
    popup.syncPlacement(null)
    assert.equal(isolated(page), false)
  } finally { popup.destroy(); window.close() }
})

test('a suspended overlay resumes in the placement it was given', () => {
  const { window, root, trigger, page } = setup()
  const popover = createPopover({ root, trigger, position: false, defaultOpen: true })
  try {
    popover.suspend()
    assert.equal(popover.syncPlacement(edgePlacement()).ok, true)
    assert.equal(isolated(page), false)
    popover.resume()
    assert.equal(root.getAttribute('data-placement'), 'edge')
    assert.equal(root.getAttribute('data-side'), 'bottom')
    assert.equal(isolated(page), true)
  } finally { popover.destroy(); window.close() }
})

test('placement churn ends with no listener, attribute, isolation or style left', () => {
  const { window, document, add, trigger, root, page } = setup()
  const backdrop = add('div'), handle = add('div', root)
  let listeners = 0
  for (const node of [document, window, trigger, root, handle, backdrop]) {
    const addListener = node.addEventListener.bind(node), removeListener = node.removeEventListener.bind(node)
    const held = new Set()
    const ids = new Map()
    const id = (type, listener, options) => {
      if (!ids.has(listener)) ids.set(listener, ids.size)
      return `${type}:${ids.get(listener)}:${options === true || options?.capture === true}`
    }
    node.addEventListener = (type, listener, options) => {
      const entry = id(type, listener, options)
      if (!held.has(entry)) { held.add(entry); listeners++ }
      addListener(type, listener, options)
    }
    node.removeEventListener = (type, listener, options) => {
      if (held.delete(id(type, listener, options))) listeners--
      removeListener(type, listener, options)
    }
  }
  const style = [root.getAttribute('style') ?? '', backdrop.getAttribute('style') ?? '', document.body.getAttribute('style') ?? '']
  const popover = createPopover({ root, trigger, defaultOpen: true })
  const base = listeners
  const sheet = edgePlacement({ swipe: swipeToDismiss() })
  for (let cycle = 0; cycle < 20; cycle++) {
    assert.equal(popover.syncPlacement(sheet, { backdrop, handle }).ok, true)
    assert.equal(popover.syncPlacement(null).ok, true)
    if (cycle % 5 === 0) { popover.handleEvent('close'); popover.handleEvent('open') }
  }
  assert.equal(listeners, base, 'a returned placement holds what it held before')
  popover.syncPlacement(sheet, { backdrop, handle })
  popover.destroy()
  assert.equal(listeners, 0)
  assert.equal(guards(document), 0)
  assert.equal(isolated(page), false)
  for (const element of [root, backdrop]) {
    for (const name of ['data-placement', 'data-side', 'data-swipe-direction', 'data-swipe', 'tabindex']) assert.equal(element.hasAttribute(name), false, name)
  }
  assert.deepEqual([root.getAttribute('style') ?? '', backdrop.getAttribute('style') ?? '', document.body.getAttribute('style') ?? ''], style)
  window.close()
})
