import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createCascadeSelect } from '../.verification-dist/cascade-select.js'
import { createSelect } from '../.verification-dist/select.js'

const settle = async () => { for (let turn = 0; turn < 4; turn++) await new Promise((resolve) => setTimeout(resolve, 0)) }

/** The surface sits outside the root, as in a portal, and holds a button beside the options. */
function fixture() {
  const window = new Window({ url: 'https://sectile.dev/' })
  const frames = []
  window.requestAnimationFrame = (callback) => frames.push(callback)
  window.cancelAnimationFrame = (handle) => { frames[handle - 1] = () => {} }
  window.ResizeObserver = window.IntersectionObserver = class { observe() {} disconnect() {} }
  const { document } = window
  Object.defineProperties(document.documentElement, {
    clientWidth: { configurable: true, value: 400 }, clientHeight: { configurable: true, value: 400 },
  })
  document.body.innerHTML = '<div id="root"><button id="trigger">open</button></div><button id="outside">next</button><section id="surface"><div id="list"><div id="a"></div><div id="b"></div></div><button id="beside">help</button></section>'
  const get = (id) => document.getElementById(id)
  const place = (element, x, y, width = 40, height = 20) => {
    element.getBoundingClientRect = () => ({ x, y, width, height, top: y, left: x, right: x + width, bottom: y + height })
    element.getClientRects = () => [element.getBoundingClientRect()]
    Object.defineProperties(element, { offsetWidth: { configurable: true, value: width }, offsetHeight: { configurable: true, value: height } })
  }
  for (const id of ['trigger', 'outside', 'surface', 'a', 'b', 'beside']) place(get(id), 100, 100)
  const flush = () => { for (const callback of frames.splice(0)) callback(0) }
  const key = (target, value) => {
    const event = new window.KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true })
    target.dispatchEvent(event)
    return event
  }
  const click = (target, detail = 1) => target.dispatchEvent(new window.MouseEvent('click', { detail, bubbles: true, cancelable: true }))
  return { window, document, place, flush, key, click, root: get('root'), trigger: get('trigger'), outside: get('outside'), surface: get('surface'), list: get('list'), a: get('a'), b: get('b'), beside: get('beside') }
}

const families = {
  select: (view, options) => {
    const connection = createSelect({ root: view.root, trigger: view.trigger, popup: view.surface, list: view.list, items: ['a', 'b'], ...options })
    connection.setItemAttributes(view.a, 'a'); connection.setItemAttributes(view.b, 'b')
    return connection
  },
  cascade: (view, options) => {
    const connection = createCascadeSelect({ root: view.root, trigger: view.trigger, popup: view.surface, nodes: [{ id: 'a', parentID: null }, { id: 'b', parentID: null }], ...options })
    connection.setColumnAttributes(view.list)
    connection.setItemAttributes(view.a, 'a'); connection.setItemAttributes(view.b, 'b')
    return connection
  },
}
const valueOf = (connection) => { const { state } = connection.getSnapshot(); return state.choice === undefined ? state.value : state.choice.selection.selected[0] ?? null }
const isOpen = (connection) => connection.getSnapshot().state.open

/** Runs one scenario for each family with its own page. */
async function each(options, scenario) {
  for (const [name, create] of Object.entries(families)) {
    const view = fixture(), log = []
    const connection = create(view, typeof options === 'function' ? options(log) : options)
    try { await scenario({ name, connection, log, ...view }) }
    finally { connection.disconnect(); view.window.close() }
  }
}

test('a select list carries the listbox role and name, and its surface stays plain', () => {
  const view = fixture()
  const select = families.select(view, { position: false, label: 'City', readOnly: true })
  try {
    assert.deepEqual(['role', 'aria-label', 'aria-readonly'].map((name) => view.list.getAttribute(name)), ['listbox', 'City', 'true'])
    assert.deepEqual(['role', 'aria-label', 'aria-readonly'].map((name) => view.surface.getAttribute(name)), [null, null, null])
  } finally { select.disconnect(); view.window.close() }
})

test('a popup outside the root takes keys from its options, and a control beside them keeps its own', async () => {
  await each({ position: false }, async ({ name, connection, trigger, a, b, beside, key, document }) => {
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(isOpen(connection), true, name)
    assert.equal(document.activeElement, a, name)
    assert.equal(key(a, 'ArrowDown').defaultPrevented, true, name); await settle()
    assert.equal(document.activeElement, b, name)
    for (const value of ['Enter', ' ', 'ArrowUp']) assert.equal(key(beside, value).defaultPrevented, false, `${name}: ${value}`)
    assert.equal(valueOf(connection), null, name)
    key(b, 'Enter')
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['b', false], name)
    assert.equal(document.activeElement, trigger, name)
  })
})

test('Escape closes from anywhere in the popup and returns focus', async () => {
  await each((log) => ({ position: false, onOpenChange: (open, details) => { log.push([open, details.inputMethod, details.reason]) } }), async ({ name, connection, log, trigger, beside, key, document }) => {
    connection.handleEvent('open'); log.length = 0
    beside.focus()
    assert.equal(key(beside, 'Escape').defaultPrevented, true, name)
    assert.deepEqual(log, [[false, 'keyboard', 'escape']], name)
    assert.equal(document.activeElement, trigger, name)
  })
})

test('every input names its cause in one request before the change', async () => {
  await each((log) => ({
    position: false,
    onOpenChangeRequest: ({ open, reason, inputMethod, event, trigger, cancelable }) => { log.push([open ? 'open' : 'close', reason, inputMethod, event?.type, trigger?.id, cancelable]) },
  }), async ({ name, connection, log, trigger, a, outside, document, window, key, click }) => {
    const take = () => log.splice(0)
    click(trigger)
    assert.deepEqual(take(), [['open', undefined, 'pointer', 'click', 'trigger', true]], name)
    click(trigger, 0)
    assert.deepEqual(take(), [['close', 'trigger', 'keyboard', 'click', 'trigger', true]], name)
    key(trigger, 'ArrowDown'); await settle()
    assert.deepEqual(take(), [['open', undefined, 'keyboard', 'keydown', 'trigger', true]], name)
    key(a, 'ArrowDown')
    assert.deepEqual(take(), [], `${name}: moving inside asks nothing`)
    click(a)
    assert.deepEqual(take(), [['close', 'select', 'pointer', 'click', undefined, true]], name)
    connection.handleEvent('open'); take()
    outside.focus()
    a.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true, composed: true, relatedTarget: outside }))
    assert.deepEqual(take(), [['close', 'focus-leave', 'programmatic', 'focusout', undefined, true]], name)
    assert.equal(document.activeElement, outside, `${name}: focus stays where it went`)
    connection.handleEvent('open'); connection.handleEvent('close')
    assert.deepEqual(take().map(([, reason, , , , cancelable]) => [reason, cancelable]), [[undefined, true], ['programmatic', false]], name)
  })
})

test('a refused opening changes nothing, and a refused selection keeps the value and the open popup', async () => {
  let refuse = true
  await each((log) => ({
    position: false,
    onOpenChangeRequest: (details) => { if (refuse) details.cancel() },
    onValueChange: (value) => { log.push(['value', value]) },
    onOpenChange: (open) => { log.push(['open', open]) },
  }), async ({ name, connection, log, trigger, a, b, key, click, document }) => {
    refuse = true
    key(trigger, 'ArrowDown'); click(trigger)
    assert.equal(isOpen(connection), false, name)
    assert.deepEqual(log, [], name)
    refuse = false
    key(trigger, 'ArrowDown'); await settle(); log.length = 0
    refuse = true
    click(b)
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['b', true], name)
    assert.deepEqual(log, [['value', 'b']], `${name}: no open change was reported`)
    assert.notEqual(document.activeElement, trigger, `${name}: focus stays in the popup`)
    assert.equal(connection.getLayerOrder() === null, false, name)
    refuse = false
    click(a)
    assert.deepEqual([valueOf(connection), isOpen(connection)], ['a', false], name)
  })
})

test('a handler that releases the control during a request ends the change', async () => {
  for (const [name, create] of Object.entries(families)) {
    const view = fixture(), changes = []
    let connection
    connection = create(view, { position: false, onOpenChangeRequest: () => { connection.disconnect() }, onOpenChange: (open) => { changes.push(open) } })
    try {
      view.click(view.trigger)
      assert.deepEqual(changes, [], name)
    } finally { connection.disconnect(); view.window.close() }
  }
})

test('the option of the first opening is focused once the popup is placed', async () => {
  await each({}, async ({ name, trigger, a, surface, key, flush, document }) => {
    trigger.focus()
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(surface.style.visibility, 'hidden', `${name}: not placed yet`)
    assert.equal(document.activeElement, trigger, name)
    flush(); await settle(); flush()
    assert.notEqual(surface.style.visibility, 'hidden', name)
    assert.equal(document.activeElement, a, name)
  })
})

test('a popup lines up with the start of its control, also after its position options are replaced', async () => {
  await each({ defaultOpen: true }, async ({ name, connection, trigger, surface, place, flush }) => {
    place(trigger, 100, 100, 200, 20); place(surface, 0, 0, 40, 20)
    connection.refresh(); flush()
    assert.equal(surface.dataset.align, 'start', name)
    connection.syncPosition({ side: 'top' }); flush()
    assert.deepEqual([surface.dataset.side, surface.dataset.align], ['top', 'start'], name)
    connection.syncPosition({ align: 'end' }); flush()
    assert.equal(surface.dataset.align, 'end', name)
  })
})

test('a popup hides with its control, and a key on the control brings both back', async () => {
  await each({ defaultOpen: true }, async ({ name, connection, trigger, a, surface, place, flush, key, document }) => {
    connection.refresh(); flush()
    place(trigger, 100, -200)
    connection.refresh(); flush()
    assert.equal(surface.hasAttribute('data-anchor-concealed'), true, name)
    assert.equal(isOpen(connection), true, name)
    let scrolled = 0
    trigger.scrollIntoView = () => { scrolled += 1; place(trigger, 100, 100) }
    trigger.focus()
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(scrolled, 1, name)
    for (let turn = 0; turn < 3; turn++) { connection.refresh(); flush(); await settle() }
    assert.equal(surface.hasAttribute('data-anchor-concealed'), false, name)
    assert.equal(document.activeElement, a, name)
  })
})

test('a removed control asks to close, and a popup told to keep stays as it is', async () => {
  await each((log) => ({ defaultOpen: true, onOpenChangeRequest: ({ reason }) => { log.push(reason) } }), async ({ name, connection, log, trigger, flush }) => {
    connection.refresh(); flush()
    trigger.remove()
    connection.refresh(); flush()
    assert.deepEqual([log, isOpen(connection)], [['anchor-hidden'], false], name)
  })
  await each({ defaultOpen: true, whenAnchorHidden: 'keep' }, async ({ name, connection, trigger, surface, place, flush }) => {
    connection.refresh(); flush()
    place(trigger, 100, -200)
    connection.refresh(); flush()
    assert.deepEqual([surface.hasAttribute('data-anchor-concealed'), isOpen(connection)], [false, true], name)
  })
})

test('a portal move keeps the focused option, and a released control leaves no trace', async () => {
  await each({ position: false }, async ({ name, connection, trigger, surface, list, a, key, document }) => {
    key(trigger, 'ArrowDown'); await settle()
    assert.equal(document.activeElement, a, name)
    connection.prepareMove()
    const target = document.createElement('div'); document.body.append(target)
    surface.remove(); target.append(surface); a.blur()
    connection.completeMove()
    assert.equal(document.activeElement, a, name)
    connection.disconnect()
    assert.deepEqual([connection.getActive(), connection.getLayerOrder(), surface.hasAttribute('data-placement')], [false, null, false], name)
    key(trigger, 'ArrowDown'); key(list, 'ArrowDown')
    assert.equal(document.activeElement, a, `${name}: keys no longer move`)
  })
})
