import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import {
  connectTransfer, createTransfer, createTransferController, toTransferEffect, toTransferEvent, tryCreateTransfer,
} from '../.verification-dist/transfer.js'

const NODES = [
  { id: 'left', parentID: null }, { id: 'right', parentID: null },
  { id: 'a', parentID: 'left' }, { id: 'b', parentID: 'left' }, { id: 'c', parentID: 'right' },
]
const LISTS = { sourceID: 'left', targetID: 'right' }
const ids = (state, bucket) => state.nodes.filter(({ parentID }) => parentID === bucket).map(({ id }) => id)

/** Two lists on a page, each with a row for every item that starts there. */
function page(t, { nodes = NODES, ...options } = {}, connect = (roots) => createTransfer({ defaultNodes: nodes, ...LISTS, ...roots, ...options })) {
  const window = new Window(), { document } = window
  t?.after(() => { window.close() })
  const element = (tag, parent) => {
    const made = document.createElement(tag)
    parent.append(made)
    return made
  }
  const source = element('div', document.body), target = element('div', document.body), rows = {}
  const connection = connect({ sourceRoot: source, targetRoot: target })
  const add = (side, id) => {
    const row = element('div', side === 'source' ? source : target)
    connection.setItemAttributes(row, { side, id })
    rows[id] = row
    return row
  }
  for (const { id, parentID } of nodes) if (parentID !== null) add(parentID === 'left' ? 'source' : 'target', id)
  const press = (at, key, more = {}) => {
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...more })
    at.dispatchEvent(event)
    return event.defaultPrevented
  }
  const click = (at) => { at.dispatchEvent(new window.MouseEvent('click', { bubbles: true, cancelable: true })) }
  const current = (root) => root.getAttribute('aria-activedescendant')
  return { window, document, source, target, rows, connection, element, add, press, click, current }
}

/** The focus as a browser reports it after a press of the mouse. */
function withoutFocusRing(...elements) {
  for (const element of elements) {
    const { matches } = element
    element.matches = (selector) => selector === ':focus-visible' ? false : matches.call(element, selector)
  }
}

test('a transfer reads the keys of a listbox, and Control with the arrow to the other list', () => {
  assert.deepEqual(toTransferEvent('source', { key: 'ArrowDown' }), { type: 'listbox', side: 'source', event: 'next' })
  assert.deepEqual(toTransferEvent('target', { key: ' ' }), { type: 'listbox', side: 'target', event: 'toggle' })
  assert.deepEqual(toTransferEvent('source', { key: 'ArrowRight', ctrlKey: true }), { type: 'move', from: 'source' })
  assert.deepEqual(toTransferEvent('source', { key: 'ArrowLeft', ctrlKey: true }, 'rtl'), { type: 'move', from: 'source' })
  assert.deepEqual(toTransferEvent('target', { key: 'ArrowRight', ctrlKey: true }, 'rtl'), { type: 'move', from: 'target' })
  for (const input of [
    { key: 'Tab' }, { key: 'ArrowDown', altKey: true }, { key: 'ArrowDown', shiftKey: true }, { key: 'ArrowDown', metaKey: true },
    { key: 'ArrowDown', ctrlKey: true }, { key: 'ArrowLeft', ctrlKey: true }, { key: 'ArrowRight', ctrlKey: true, altKey: true }, { key: ' ', shiftKey: true },
  ]) assert.equal(toTransferEvent('source', input), null)
  assert.deepEqual(toTransferEffect({ type: 'focus', side: 'source', id: null }), { type: 'set-active-descendant', side: 'source', id: null })
  assert.deepEqual(toTransferEffect({ type: 'activate', side: 'target', id: 'c' }), { type: 'dispatch-activation', side: 'target', id: 'c' })
})

test('two named lists keep the focus and tell which item is chosen and which is current', (t) => {
  const { document, source, target, rows, connection, press, current, add } = page(t, { sourceLabel: 'Available', targetLabel: 'Assigned' })
  assert.deepEqual([source, target].map((list) => ['role', 'aria-label', 'aria-multiselectable', 'tabindex', 'data-part'].map((name) => list.getAttribute(name))), [
    ['listbox', 'Available', 'true', '0', 'source'], ['listbox', 'Assigned', 'true', '0', 'target'],
  ])
  assert.equal(current(source), null)
  source.focus()
  assert.equal(current(source), rows.a.id)
  assert.equal(press(source, ' '), true)
  assert.deepEqual(['role', 'aria-selected', 'data-highlighted', 'data-scope', 'data-transfer-side', 'tabindex'].map((name) => rows.a.getAttribute(name)), ['option', 'true', '', 'transfer', 'source', '-1'])
  assert.equal(press(source, 'ArrowRight', { ctrlKey: true }), true)
  assert.deepEqual(ids(connection.state, 'right'), ['c', 'a'])
  assert.equal(current(source), rows.b.id)
  assert.equal(rows.a.getAttribute('aria-selected'), 'false', 'a row that still stands in the old list has nothing to show')
  assert.equal(document.activeElement === source, true, 'the person stays in the list that the item left')
  const moved = add('target', 'a')
  connection.focus('target')
  assert.equal(current(target), rows.c.id)
  press(target, 'End')
  assert.equal(current(target), moved.id)
  connection.releaseItem(moved, 'a')
  assert.equal(current(target), null)
  connection.destroy()
  assert.equal(source.getAttribute('role'), null)
  assert.equal(source.getAttribute('aria-label'), null)
  assert.equal(press(source, 'Home'), false)
})

test('a list is entered by a key or by the application, and not by a press beside the items', (t) => {
  const { source, target, rows, connection, current } = page(t, { defaultSourceValue: ['b'] })
  withoutFocusRing(source, target)
  source.focus()
  assert.equal(current(source), null)
  source.blur()
  connection.focus('source')
  assert.equal(current(source), rows.b.id, 'a chosen item comes before the first one')
  target.focus()
  source.focus()
  assert.equal(current(source), rows.b.id)
  assert.equal(current(target), null)
})

test('a press chooses an item and brings the focus to its list', (t) => {
  const updates = [], { document, source, target, rows, connection, element, click, current } = page(t, { onUpdate: () => updates.push(1), disabledItems: ['b'] })
  click(rows.a)
  assert.equal(document.activeElement === source, true)
  assert.deepEqual([connection.state.source.selection.selected, current(source), updates.length], [['a'], rows.a.id, 1])
  click(rows.b)
  assert.deepEqual([connection.state.source.selection.selected, current(source), rows.b.getAttribute('aria-disabled')], [['a'], rows.a.id, 'true'])
  const button = element('button', rows.c), name = element('span', rows.c)
  click(button)
  assert.deepEqual([connection.state.target.selection.selected, document.activeElement === source], [[], true], 'a control inside an item acts for itself')
  const search = element('input', document.body)
  search.focus()
  click(name)
  assert.deepEqual([connection.state.target.selection.selected, document.activeElement === search], [['c'], true], 'a field that keeps the focus on a press keeps it')
  rows.c.addEventListener('click', (event) => event.preventDefault())
  click(rows.c)
  assert.deepEqual(connection.state.target.selection.selected, ['c'])
  assert.equal(target.getAttribute('tabindex'), '0')
})

test('an owner of the nodes decides on a move, whenever it answers', (t) => {
  for (const answer of ['refuses', 'inside', 'later']) {
    let asked, updates = 0, connection
    const { source, rows, press, current } = page(t, {}, (roots) => {
      connection = createTransfer({
        nodes: NODES, ...LISTS, defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a', ...roots, onUpdate: () => { updates += 1 },
        onMove: (move) => { asked = move; if (answer === 'inside') assert.equal(connection.syncControlledValues({ nodes: move.nodes }).ok, true) },
      })
      return connection
    })
    source.focus()
    assert.equal(press(source, 'ArrowRight', { ctrlKey: true }), true)
    assert.deepEqual([asked.from, asked.ids], ['source', ['a']])
    if (answer !== 'inside') assert.deepEqual([ids(connection.state, 'left'), current(source), rows.a.getAttribute('aria-selected')], [['a', 'b'], rows.a.id, 'true'])
    if (answer === 'later') connection.syncControlledValues({ nodes: asked.nodes })
    if (answer !== 'refuses') assert.deepEqual([ids(connection.state, 'left'), current(source), rows.a.getAttribute('aria-selected')], [['b'], rows.b.id, 'false'])
    assert.equal(updates, answer === 'later' ? 2 : 1, answer)
  }
})

test('a press on an item does not enter the list a second time, and leads nowhere on one that is disabled', (t) => {
  const asked = []
  const { document, source, rows, connection, click, current } = page(t, {
    sourceHighlightedValue: null, onSourceHighlightedValueChange: ({ value }) => asked.push(value), disabledItems: ['a'],
  })
  click(rows.a)
  assert.deepEqual([asked, document.activeElement === source], [[], false])
  click(rows.b)
  assert.deepEqual([asked, document.activeElement === source, current(source)], [['b'], true, null])
  source.blur()
  const ended = page(t, { onTargetValueChange: () => ended.connection.destroy() })
  ended.click(ended.rows.c)
  assert.equal(ended.document.activeElement === ended.target, false, 'the lists are gone')
  assert.equal(connection.state.source.selection.has('b'), true)
})

test('an item keeps its own id, gets another element, and can come back', (t) => {
  const { source, rows, connection, element, click, current } = page(t, {}, (roots) =>
    createTransfer({ nodes: NODES, ...LISTS, ...roots, disabledItems: ['a'] }))
  const own = element('div', source)
  own.id = 'own'
  connection.setItemAttributes(own, { side: 'source', id: 'b' })
  click(rows.b)
  assert.deepEqual(connection.state.source.selection.selected, [], 'the former element is no item any more')
  click(own)
  assert.deepEqual([connection.state.source.selection.selected, current(source), own.id], [['b'], 'own', 'own'])
  assert.equal(rows.a.getAttribute('aria-disabled'), 'true')
  connection.syncControlledValues({ nodes: NODES.filter(({ id }) => id !== 'a') })
  assert.equal(rows.a.getAttribute('aria-disabled'), null)
  connection.syncControlledValues({ nodes: NODES })
  assert.equal(rows.a.getAttribute('aria-disabled'), 'true')
})

test('keys of a control inside an item stay with it, and every other one leads back to the list', (t) => {
  const { document, source, rows, connection, element, press, current } = page(t)
  const field = element('input', rows.a), button = element('button', rows.a)
  field.focus()
  for (const key of ['ArrowDown', ' ', 'Enter', 'b']) assert.equal(press(field, key), false)
  button.focus()
  for (const key of [' ', 'Enter', 'Tab']) assert.equal(press(button, key), false)
  assert.equal(connection.state.source.cursor.current, null)
  assert.equal(document.activeElement === button, true)
  assert.equal(press(button, 'ArrowDown'), true)
  assert.equal(document.activeElement === source, true)
  assert.equal(current(source), rows.a.id)
})

test('the focus in an item that goes to the other list stays in the old one', (t) => {
  const { document, source, rows, connection, element } = page(t)
  const [a, b] = [rows.a, rows.b].map((row) => element('button', row))
  a.focus()
  connection.move('source', ['a'])
  connection.releaseItem(rows.a, 'a')
  rows.a.remove()
  assert.equal(document.activeElement === source, true)
  b.focus()
  connection.releaseItem(rows.b, 'b')
  assert.equal(document.activeElement === b, true, 'a row that only gets another element keeps the focus where it is')
})

test('new rules, lists and directions come without a new connection', (t) => {
  const { source, target, rows, connection, press, current } = page(t, { direction: 'rtl', defaultTargetHighlightedValue: 'c' })
  assert.equal(source.getAttribute('dir'), 'rtl')
  assert.equal(press(source, 'ArrowRight', { ctrlKey: true }), false)
  connection.move('source', ['a'])
  press(target, ' ')
  assert.equal(press(target, 'ArrowRight', { ctrlKey: true }), true)
  assert.deepEqual(ids(connection.state, 'left'), ['b', 'c'])
  assert.equal(connection.configure({ ...LISTS, disabledItems: ['a'], readOnly: true }).ok, true)
  assert.equal(source.getAttribute('dir'), null)
  connection.setItemAttributes(rows.a, { side: 'target', id: 'a' })
  assert.deepEqual([rows.a.getAttribute('aria-disabled'), rows.b.getAttribute('aria-disabled'), source.getAttribute('aria-readonly')], ['true', null, 'true'])
  assert.equal(press(source, ' '), true, 'the page does not scroll for a key that means something')
  assert.deepEqual(connection.state.source.selection.selected, [])
  connection.configure({ ...LISTS, disabled: true })
  assert.deepEqual([source.getAttribute('tabindex'), source.getAttribute('aria-disabled'), rows.b.getAttribute('aria-disabled')], ['-1', 'true', 'true'])
  assert.equal(press(source, 'Home'), false)
  assert.equal(connection.configure({ sourceID: 'right', targetID: 'left' }).ok, true)
  connection.setItemAttributes(rows.a, { side: 'source', id: 'a' })
  source.append(rows.a)
  press(source, 'Home')
  assert.equal(current(source), rows.a.id)
  assert.equal(connection.configure({ sourceID: 'none', targetID: 'left' }).error.code, 'transfer-bucket-invalid')
  assert.equal(current(source), rows.a.id)
})

test('the name and the direction that an author wrote stand until the application gives others', (t) => {
  const { source, target, connection } = page(t, {}, (roots) => {
    roots.sourceRoot.setAttribute('aria-labelledby', 'heading')
    roots.targetRoot.setAttribute('dir', 'rtl')
    return createTransfer({ defaultNodes: NODES, ...LISTS, ...roots, sourceLabel: 'Other' })
  })
  assert.deepEqual([source.getAttribute('aria-label'), target.getAttribute('dir')], [null, 'rtl'])
  connection.setPaneAttributes('target', 'Theirs')
  assert.equal(target.getAttribute('aria-label'), 'Theirs')
  connection.setPaneAttributes('target')
  assert.equal(target.getAttribute('aria-label'), null)
  connection.destroy()
  assert.deepEqual([target.getAttribute('dir'), target.getAttribute('role')], ['rtl', null])
})

test('a borrowed controller is shown, whoever changes it, and outlives its connection', (t) => {
  let closed = false
  const controller = createTransferController({ defaultNodes: NODES, ...LISTS, policies: { eligible: (id) => id !== 'b' || !closed } }).value
  const connect = (roots) => connectTransfer({ controller, ...roots })
  const { source, target, rows, connection, current, press } = page(t, {}, connect)
  controller.handleEvent({ type: 'listbox', side: 'source', event: { type: 'toggle', id: 'b' } })
  assert.deepEqual([rows.b.getAttribute('aria-selected'), current(source)], ['true', rows.b.id])
  closed = true
  assert.equal(rows.b.getAttribute('aria-disabled'), null)
  connection.render()
  assert.equal(rows.b.getAttribute('aria-disabled'), 'true')
  connection.disconnect()
  connection.disconnect()
  assert.deepEqual([connection.handleEvent({ type: 'move-all', from: 'source' }), press(source, 'Home')], [false, false])
  connection.setItemAttributes(rows.a, { side: 'target', id: 'a' })
  connection.render()
  connection.focus('target')
  const next = connect({ sourceRoot: source, targetRoot: target })
  assert.equal(controller.getSnapshot().state.source.selection.has('b'), true)
  assert.equal(press(source, 'Home'), true)
  next.disconnect()
})

test('Escape clears a choice, and is left to a dialog around the lists when there is none', (t) => {
  const { source, connection, press } = page(t, { defaultSourceValue: ['a'] })
  assert.equal(press(source, 'Escape'), true)
  assert.deepEqual(connection.state.source.selection.selected, [])
  assert.equal(press(source, 'Escape'), false)
})

test('letters find an item, and the input method and shortcuts keep their keys', (t) => {
  let updates = 0
  const { source, rows, connection, press, current } = page(t, { typeahead: { textValue: (id) => id }, onUpdate: () => { updates += 1 } })
  source.focus()
  updates = 0
  assert.equal(press(source, 'b'), true)
  assert.deepEqual([current(source), updates], [rows.b.id, 1])
  for (const [key, more] of [['a', { isComposing: true }], ['a', { ctrlKey: true }], ['a', { altKey: true }], ['a', { metaKey: true }], ['Tab'], [' ', { shiftKey: true }], ['z']]) {
    assert.equal(press(source, key, more), false, key)
  }
  assert.deepEqual([current(source), updates, connection.state.source.selection.selected], [rows.b.id, 1, []])
})

test('every callback of a move runs, and the page shows it, when one of them fails', (t) => {
  const first = Error('move'), last = Error('update')
  const { source, rows, connection, current } = page(t, {
    defaultSourceValue: ['a'], defaultSourceHighlightedValue: 'a', onMove: () => { throw first }, onUpdate: () => { throw last },
  })
  assert.throws(() => connection.move('source'), ({ errors }) => { assert.deepEqual(errors, [first, last]); return true })
  assert.deepEqual([ids(connection.state, 'left'), current(source), rows.a.getAttribute('aria-selected')], [['b'], rows.b.id, 'false'])
})

test('the current item is scrolled into view where the person is', (t) => {
  const { source, rows, connection, press } = page(t), seen = []
  for (const [id, row] of Object.entries(rows)) row.scrollIntoView = (options) => seen.push([id, options])
  connection.handleEvent({ type: 'listbox', side: 'source', event: 'first' })
  assert.deepEqual(seen, [], 'nobody is in the list')
  source.focus()
  press(source, 'End')
  assert.deepEqual(seen, [['b', { block: 'nearest', inline: 'nearest' }]])
})

test('a transfer needs two lists beside each other', (t) => {
  const { source, target, document } = page(t), outer = document.createElement('div')
  outer.append(target)
  for (const roots of [{ sourceRoot: source, targetRoot: source }, { sourceRoot: target, targetRoot: outer }, { sourceRoot: outer, targetRoot: target }]) {
    assert.equal(tryCreateTransfer({ defaultNodes: NODES, ...LISTS, ...roots }).error.code, 'invalid-boundary')
    assert.throws(() => connectTransfer({ controller: createTransferController({ defaultNodes: NODES, ...LISTS }).value, ...roots }), TypeError)
  }
  const failure = Error('attach'), clean = document.createElement('div'), broken = document.createElement('div')
  let attached = 0
  for (const [name, step] of [['addEventListener', 1], ['removeEventListener', -1]]) {
    const { [name]: original } = clean
    clean[name] = (...args) => { attached += step; return original.apply(clean, args) }
  }
  broken.addEventListener = () => { throw failure }
  assert.throws(() => createTransfer({ defaultNodes: NODES, ...LISTS, sourceRoot: clean, targetRoot: broken }), (error) => error === failure)
  assert.equal(attached, 0)
})

test('a step writes only the rows that it changes', (t) => {
  for (const size of [16, 512]) {
    const nodes = [...NODES.slice(0, 2), ...Array.from({ length: size }, (_, index) => ({ id: `item${index}`, parentID: 'left' }))]
    const { source, rows, connection, press, current } = page(t, { nodes, defaultSourceValue: ['item3'] })
    source.focus()
    const written = new Set()
    for (const [id, row] of Object.entries(rows)) for (const name of ['setAttribute', 'removeAttribute']) {
      const { [name]: original } = row
      row[name] = (...args) => { written.add(id); return original.apply(row, args) }
    }
    press(source, 'End')
    assert.equal(current(source), rows[`item${size - 1}`].id)
    assert.deepEqual([...written], ['item3', `item${size - 1}`])
    written.clear()
    press(source, 'Escape')
    assert.deepEqual([...written], ['item3'])
    written.clear()
    connection.render()
    assert.deepEqual([...written], [])
  }
})

/** An element that no test page keeps alive. */
class PlainElement {
  #attributes = new Map()
  id = ''
  ownerDocument = { activeElement: null }
  getAttribute(name) { return this.#attributes.get(name) ?? null }
  setAttribute(name, value) { this.#attributes.set(name, String(value)) }
  removeAttribute(name) { this.#attributes.delete(name) }
  contains(other) { return other === this }
  addEventListener() {}
  removeEventListener() {}
}

test('a connection that ended holds neither the page nor its callbacks',{ skip: typeof global.gc !== 'function' }, async () => {
  for (const borrowed of [false, true]) {
    const controller = createTransferController({ defaultNodes: NODES, ...LISTS }).value
    const held = (() => {
      const payload = { updates: 0 }, onUpdate = () => { payload.updates += 1 }
      const roots = { sourceRoot: new PlainElement(), targetRoot: new PlainElement() }, row = new PlainElement()
      const connection = borrowed
        ? connectTransfer({ controller, ...roots, onUpdate })
        : createTransfer({ defaultNodes: NODES, ...LISTS, ...roots, onUpdate })
      connection.setItemAttributes(row, { side: 'source', id: 'a' })
      connection.move('source', ['a'])
      assert.equal(payload.updates, 1)
      if (borrowed) connection.disconnect()
      else connection.destroy()
      return { connection, source: new WeakRef(roots.sourceRoot), target: new WeakRef(row), payload: new WeakRef(payload) }
    })()
    for (let turn = 0; turn < 25; turn += 1) { await new Promise((resolve) => setImmediate(resolve)); global.gc() }
    assert.deepEqual([held.source, held.target, held.payload].map((reference) => reference.deref() === undefined), [true, true, true])
    assert.equal(typeof held.connection.render, 'function')
  }
})
