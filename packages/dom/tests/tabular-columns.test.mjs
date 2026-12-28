import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createClientTabularSource, resolveClientTabularRequest } from '@sectile/tabular/source'
import { BindingScope } from '../.verification-dist/tabular/bindings/scope.js'
import { createDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { createDataTable, getDataTableColumnAttributes, getDataTableRootAttributes } from '../.verification-dist/tabular/data-table.js'
import {
  getTabularGridCellAttributes,
  getTabularGridColumnHeaderAttributes,
  getTabularGridHeaderAttributes,
  getTabularGridRootAttributes,
  omittedColumnRoom,
  spannedColumnIDs,
} from '../.verification-dist/tabular/grid/data-grid.attributes.js'

const schema = [
  { id: 'a', label: 'Alpha', capabilities: ['sort'], size: 100, minSize: 40, maxSize: 400, autoSize: true },
  { id: 'b', label: 'Beta', capabilities: ['sort'], size: 120 },
  { id: 'c', label: 'Gamma', capabilities: ['sort'], minSize: 60, grow: 1 },
  { id: 'd', label: 'Delta', capabilities: ['sort'], size: 90 },
]
const records = [{ id: 'r1', a: 1, b: 2, c: 3, d: 4 }, { id: 'r2', a: 5, b: 6, c: 7, d: 8 }]

function response(controller, columns = schema) {
  const source = createClientTabularSource({
    records: records.map((record) => ({ ...Object.fromEntries(columns.map((column) => [column.id, 1])), id: record.id, ...record })),
    columnSchema: { revision: 0, columns, headers: [] },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const request = controller.getSnapshot().tabular?.state.requestState.pendingRequest ?? controller.getSnapshot().state.requestState.pendingRequest
  const result = resolveClientTabularRequest(source, request)
  assert.equal(result.ok, true)
  return result.value
}

/** A window whose animation frames, resize observers and scroll geometry the test drives by hand. */
function setup() {
  const window = new Window()
  const frames = new Map()
  let frameID = 0
  window.requestAnimationFrame = (callback) => { frames.set(++frameID, callback); return frameID }
  window.cancelAnimationFrame = (id) => { frames.delete(id) }
  const observers = new Set()
  window.ResizeObserver = class {
    constructor(callback) { this.callback = callback; this.observed = new Set() }
    observe(element) { this.observed.add(element); observers.add(this) }
    disconnect() { this.observed.clear(); observers.delete(this) }
  }
  const scrolls = new Map()
  const add = window.HTMLElement.prototype.addEventListener
  const remove = window.HTMLElement.prototype.removeEventListener
  window.HTMLElement.prototype.addEventListener = function(type, listener, options) {
    if (type === 'scroll') scrolls.set(listener, this)
    return add.call(this, type, listener, options)
  }
  window.HTMLElement.prototype.removeEventListener = function(type, listener, options) {
    if (type === 'scroll') scrolls.delete(listener)
    return remove.call(this, type, listener, options)
  }
  const flush = () => {
    const pending = [...frames.values()]
    frames.clear()
    for (const callback of pending) callback(0)
  }
  return { window, frames, observers, scrolls, flush }
}

function mountGrid(env, options = {}) {
  const { window } = env
  const viewport = window.document.createElement('div')
  const root = window.document.createElement('div')
  viewport.append(root)
  window.document.body.append(viewport)
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: options.width ?? 800 })
  const connection = createDataGrid({
    columns: options.columns ?? schema,
    root,
    viewport,
    initialValues: options.initialValues,
    headers: options.headerNodes,
    columnSizes: options.columnSizes,
    defaultColumnSizes: options.defaultColumnSizes,
    onColumnSizesChange: options.onColumnSizesChange,
    liveRegion: options.liveRegion,
  })
  if (options.view !== false) assert.equal(connection.synchronizeView(response(connection.controller, options.columns ?? schema)).ok, true)
  const headers = new Map()
  const cells = new Map()
  for (const column of options.columns ?? schema) {
    const header = window.document.createElement('div')
    header.textContent = column.label
    root.append(header)
    connection.setColumnHeaderAttributes(header, { columnID: column.id })
    headers.set(column.id, header)
    if (options.view === false) continue
    const cell = window.document.createElement('div')
    root.append(cell)
    assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: column.id } }).ok, true)
    cells.set(column.id, cell)
  }
  return { connection, root, viewport, headers, cells }
}

const property = (root, name) => root.style.getPropertyValue(name)

test('DOM DataGrid writes column sizes as root custom properties and points cells at them once', () => {
  const env = setup()
  const { connection, root, headers, cells } = mountGrid(env)
  const slot = (columnID) => /var\((--sectile-column-size-\d+)\)/.exec(cells.get(columnID).style.getPropertyValue('inline-size'))[1]
  assert.equal(property(root, slot('a')), '100px')
  assert.equal(property(root, slot('b')), '120px')
  assert.equal(property(root, slot('d')), '90px')
  assert.equal(headers.get('a').style.getPropertyValue('inline-size'), cells.get('a').style.getPropertyValue('inline-size'))
  // A grid column that grows starts at its minimum and takes the rest of the viewport.
  assert.equal(property(root, slot('c')), `${800 - 100 - 120 - 90}px`)

  const cellWrites = []
  for (const cell of cells.values()) {
    const set = cell.style.setProperty
    cell.style.setProperty = (...args) => { cellWrites.push(args); return set.apply(cell.style, args) }
  }
  const rootWrites = []
  const set = root.style.setProperty
  root.style.setProperty = (name, value) => { rootWrites.push([name, value]); return set.call(root.style, name, value) }
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a', step: 10 })
  handle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(connection.getColumnSizeState().values.a, 110)
  assert.equal(cellWrites.length, 0, 'a resize writes no cell')
  assert.deepEqual(rootWrites.map(([name]) => name).sort(), [slot('a')], 'only the resized column changes')
  assert.equal(property(root, slot('c')), `${800 - 100 - 120 - 90}px`, 'the grower keeps the width it had and does not absorb the change')
  assert.deepEqual(connection.getColumnSizeState().values, { a: 110, c: 800 - 100 - 120 - 90 }, 'the grower is held at that width')
  connection.disconnect()
  assert.equal(root.getAttribute('style') ?? '', '', 'disconnect removes every property the layout wrote')
})

test('DOM DataGrid pointer resize holds the growers for the drag and Escape gives the declared sizes back', () => {
  const env = setup()
  const { connection, headers } = mountGrid(env)
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  const view = env.window
  const press = (type, clientX) => (type === 'pointerdown' ? handle : view).dispatchEvent(new view.PointerEvent(type, { button: 0, buttons: 1, isPrimary: true, pointerId: 3, clientX, clientY: 5, bubbles: true, cancelable: true }))
  press('pointerdown', 100)
  press('pointermove', 130)
  assert.deepEqual(connection.getColumnSizeState().values, { a: 130, c: 490 }, 'the resized column follows the pointer and the grower stays')
  handle.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
  assert.deepEqual(connection.getColumnSizeState().values, {}, 'Escape returns both to what the schema declares')
  connection.disconnect()
})

test('DOM a resize that leaves the column as it was holds nothing and reports nothing', () => {
  const env = setup()
  const told = []
  const columns = schema.map((column) => column.id === 'a' ? { ...column, minSize: 80, maxSize: 200 } : column)
  const { connection, headers } = mountGrid(env, { columns, onColumnSizesChange: ({ values }) => told.push(values) })
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  const view = env.window
  const press = (type, clientX, clientY = 5) => (type === 'pointerdown' ? handle : view).dispatchEvent(new view.PointerEvent(type, { button: 0, buttons: 1, isPrimary: true, pointerId: 3, clientX, clientY, bubbles: true, cancelable: true }))
  press('pointerdown', 100)
  press('pointermove', 100, 9)
  press('pointerup', 100, 9)
  assert.deepEqual([told, connection.getColumnSizeState()], [[], { revision: 0, values: {} }])

  // The browser takes the pointer away, as it does to scroll the page.
  press('pointerdown', 100)
  press('pointermove', 150)
  assert.equal(told.splice(0).length, 1)
  press('pointercancel', 150)
  assert.deepEqual([told.splice(0), connection.getColumnSizeState().values], [[{}], {}])

  press('pointerdown', 100)
  for (const x of [230, 260, 290]) press('pointermove', x)
  press('pointerup', 290)
  assert.deepEqual(told.splice(0).map(({ a }) => a), [200], 'moves past the limit change nothing more')
  handle.dispatchEvent(new view.KeyboardEvent('keydown', { key: 'End', bubbles: true, cancelable: true }))
  assert.deepEqual(told, [])
  connection.disconnect()
})

test('DOM refused controlled values leave the column sizes as they were', () => {
  const env = setup()
  const columnState = { order: schema.map(({ id }) => id), hidden: [], pinnedStart: [], pinnedEnd: [] }
  const root = env.window.document.createElement('div')
  env.window.document.body.append(root)
  const connection = createDataGrid({ columns: schema, root, controlled: { columnState: true }, initialValues: { columnState }, columnSizes: { a: 100 } })
  assert.equal(connection.synchronizeView(response(connection.controller, schema)).ok, true)
  const before = connection.getColumnSizeState()
  assert.equal(connection.syncControlledValues({ columnSizes: { a: 333 }, columnState: { ...columnState, order: ['zz'] } }).ok, false)
  assert.equal(connection.getColumnSizeState(), before)
  assert.equal(connection.syncControlledValues({ columnSizes: { a: 333 }, columnState }).ok, true)
  assert.deepEqual(connection.getColumnSizeState().values, { a: 333 })
  connection.disconnect()
})

test('DOM DataGrid pointer resize writes only the cells of the changed columns while it lasts', () => {
  const env = setup()
  const pinned = schema.map((column) => column.id === 'a' || column.id === 'b' ? { ...column, initialPin: 'start' } : column)
  const { connection, root, headers, cells } = mountGrid(env, { columns: pinned })
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  const view = env.window
  const press = (type, clientX) => (type === 'pointerdown' ? handle : view).dispatchEvent(new view.PointerEvent(type, { button: 0, buttons: 1, isPrimary: true, pointerId: 3, clientX, clientY: 5, bubbles: true, cancelable: true }))
  const size = (element) => element.style.getPropertyValue('inline-size')
  const offset = (element) => element.style.getPropertyValue('--sectile-pin-offset')
  const before = new Map([...cells, ...headers].map(([id, element]) => [element, [id, size(element), offset(element)]]))
  // A grid drawn inside a cell names its columns the same way and is not part of this gesture.
  const inner = view.document.createElement('div')
  inner.setAttribute('data-column-sizing', '')
  const innerCell = view.document.createElement('div')
  innerCell.style.setProperty('inline-size', size(cells.get('a')))
  inner.append(innerCell)
  cells.get('d').append(inner)

  press('pointerdown', 100)
  press('pointermove', 110)
  const writes = []
  for (const [name, element] of [['root', root], ...cells]) {
    const set = element.style.setProperty
    element.style.setProperty = (...args) => { writes.push([name, ...args]); return set.apply(element.style, args) }
  }
  press('pointermove', 130)
  assert.deepEqual(writes, [['a', 'inline-size', '130px'], ['b', '--sectile-pin-offset', '130px']], 'the resized column and the pin after it')
  assert.equal(size(headers.get('a')), '130px')
  assert.equal(innerCell.style.getPropertyValue('inline-size'), before.get(cells.get('a'))[1])
  const late = view.document.createElement('div')
  root.append(late)
  assert.equal(connection.registerCell(late, { cell: { rowID: 'r2', columnID: 'a' } }).ok, true)
  assert.equal(size(late), '130px', 'a cell that mounts during the drag takes the present size')
  press('pointermove', 140)
  assert.equal(size(late), '140px')

  press('pointerup', 140)
  for (const [element, [id, ...expected]] of before) assert.deepEqual([size(element), offset(element)], expected, `${id} reads the root again`)
  assert.equal(size(late), before.get(cells.get('a'))[1])
  assert.equal(property(root, /var\((.+)\)/.exec(size(cells.get('a')))[1]), '140px')
  assert.equal(property(root, /var\((.+)\)/.exec(offset(cells.get('b')))[1]), '140px')
  connection.disconnect()
})

test('DOM a cell that its host renders again during a resize keeps the present size, and nothing watches it afterwards', async () => {
  const env = setup()
  const view = env.window
  // The observers of styles. The grid also watches whether its focused cell is removed.
  const watching = new Set(), Observer = view.MutationObserver
  view.MutationObserver = class extends Observer {
    observe(target, options) { if (options.attributes) watching.add(this); return super.observe(target, options) }
    disconnect() { watching.delete(this); return super.disconnect() }
  }
  const { connection, headers, cells } = mountGrid(env)
  const handle = view.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  const press = (type, clientX) => (type === 'pointerdown' ? handle : view).dispatchEvent(new view.PointerEvent(type, { button: 0, buttons: 1, isPrimary: true, pointerId: 3, clientX, clientY: 5, bubbles: true, cancelable: true }))
  const cell = cells.get('a')
  const rendered = cell.style.getPropertyValue('inline-size')
  press('pointerdown', 100)
  press('pointermove', 110)
  press('pointermove', 130)
  assert.equal(watching.size, 1)
  cell.style.setProperty('inline-size', rendered)
  await new Promise((resolve) => setTimeout(resolve, 0))
  assert.equal(cell.style.getPropertyValue('inline-size'), '130px')
  cell.style.setProperty('inline-size', rendered)
  press('pointermove', 140)
  assert.equal(cell.style.getPropertyValue('inline-size'), '140px', 'a move that comes first answers it too')
  press('pointerup', 140)
  assert.equal(cell.style.getPropertyValue('inline-size'), rendered)
  assert.equal(watching.size, 0)
  press('pointerdown', 140)
  press('pointermove', 150)
  press('pointermove', 160)
  connection.disconnect()
  assert.equal(watching.size, 0, 'a connection that ends in the middle of a gesture leaves no observer')
})

test('DOM DataGrid columns that declare neither a size nor a weight share the remaining width', () => {
  const env = setup()
  const open = ['x', 'y', 'z'].map((id) => ({ id, label: id.toUpperCase(), capabilities: [] }))
  const { connection, root, cells } = mountGrid(env, { columns: open, width: 900 })
  const sizeOf = (columnID) => property(root, /var\((--sectile-column-size-\d+)\)/.exec(cells.get(columnID).style.getPropertyValue('inline-size'))[1])
  assert.deepEqual(['x', 'y', 'z'].map(sizeOf), ['300px', '300px', '300px'])
  assert.equal(root.hasAttribute('data-column-sizing'), true)
  assert.equal(property(root, '--sectile-columns-size'), '', 'a growing layout fills its viewport, so it has no fixed total')
  connection.disconnect()
  assert.equal(root.hasAttribute('data-column-sizing'), false)
})

test('DOM DataGrid pins a header that mounted before its column schema arrived', () => {
  const env = setup()
  const { window } = env
  const viewport = window.document.createElement('div')
  const root = window.document.createElement('div')
  viewport.append(root)
  window.document.body.append(viewport)
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 800 })
  const pinnedSchema = schema.map((column) => (column.id === 'd' ? { ...column, initialPin: 'end' } : column))
  const connection = createDataGrid({ columns: pinnedSchema, root, viewport })
  const header = window.document.createElement('div')
  root.append(header)
  connection.setColumnHeaderAttributes(header, { columnID: 'd' })
  assert.equal(connection.synchronizeView(response(connection.controller, pinnedSchema)).ok, true)
  assert.equal(header.getAttribute('data-pinned'), 'end')
  assert.equal(header.getAttribute('data-pin-edge'), 'end')
  connection.disconnect()
})

test('DOM DataGrid gives a group header the sizes of the columns it spans, so it follows a resize', () => {
  const env = setup()
  const { window } = env
  const root = window.document.createElement('div')
  window.document.body.append(root)
  const headers = [
    { kind: 'group', id: 'ab', label: 'AB', children: [{ kind: 'column', id: 'h:a', columnID: 'a' }, { kind: 'column', id: 'h:b', columnID: 'b' }] },
    { kind: 'column', id: 'h:c', columnID: 'c' },
    { kind: 'column', id: 'h:d', columnID: 'd' },
  ]
  const connection = createDataGrid({ columns: schema, root })
  const group = window.document.createElement('div')
  root.append(group)
  const source = createClientTabularSource({
    records: records.map((record) => ({ ...record })),
    columnSchema: { revision: 0, columns: schema, headers },
    getRowID: (record) => record.id,
    getValue: (record, columnID) => record[columnID],
  })
  const request = connection.controller.getSnapshot().tabular?.state.requestState.pendingRequest ?? connection.controller.getSnapshot().state.requestState.pendingRequest
  const resolved = resolveClientTabularRequest(source, request)
  assert.equal(resolved.ok, true)
  assert.equal(connection.synchronizeView(resolved.value).ok, true)
  connection.setColumnHeaderAttributes(group, { headerNodeID: 'ab' })
  assert.match(group.style.getPropertyValue('inline-size'), /^calc\(var\(--sectile-column-size-0\) \+ var\(--sectile-column-size-1\)\)$/)
  connection.disconnect()
})

test('DOM DataTable leaves a column without a size to its content', () => {
  const env = setup()
  const { window } = env
  const table = window.document.createElement('table')
  const viewport = window.document.createElement('div')
  viewport.append(table)
  window.document.body.append(viewport)
  const open = ['x', 'y'].map((id) => ({ id, label: id, capabilities: [] }))
  const connection = createDataTable({ columns: open, table, viewport })
  assert.equal(connection.synchronizeView(response(connection.controller, open)).ok, true)
  const cell = window.document.createElement('td')
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'x' } }).ok, true)
  assert.equal(table.hasAttribute('data-column-sizing'), false, 'no size, no fixed layout')
  assert.equal(env.observers.size, 0)
  connection.disconnect()
})

test('DOM DataTable whose columns all have a size is exactly their sum wide', () => {
  const env = setup()
  const { window } = env
  const table = window.document.createElement('table')
  const viewport = window.document.createElement('div')
  viewport.append(table)
  window.document.body.append(viewport)
  const sized = [{ id: 'x', label: 'X', capabilities: [], size: 100 }, { id: 'y', label: 'Y', capabilities: [], size: 60 }]
  const connection = createDataTable({ columns: sized, table, viewport })
  assert.equal(connection.synchronizeView(response(connection.controller, sized)).ok, true)
  assert.equal(table.hasAttribute('data-column-sizing'), true)
  assert.equal(property(table, '--sectile-columns-size'), '160px')
  connection.disconnect()
  assert.equal(property(table, '--sectile-columns-size'), '')
})

test('DOM a pinned column that only grows measures the default size, not its minimum', () => {
  const env = setup()
  const columns = [{ id: 'a', label: 'Alpha', grow: 1 }, { id: 'b', label: 'Beta', size: 100 }, { id: 'c', label: 'Gamma', size: 80 }]
  const columnState = { order: ['a', 'b', 'c'], hidden: [], pinnedStart: ['a', 'b'], pinnedEnd: [] }
  const { root, cells } = mountGrid(env, { columns, initialValues: { columnState } })
  const read = (columnID, name) => property(root, new RegExp(`var\\((--sectile-${name}-\\d+)\\)`).exec(cells.get(columnID).style.getPropertyValue(name === 'column-size' ? 'inline-size' : '--sectile-pin-offset'))[1])
  assert.equal(read('a', 'column-size'), '120px', 'a pinned region never grows, so a grow-only column takes the default size')
  assert.equal(read('b', 'column-offset'), '120px', 'the next pinned column sticks after the default size')
})

test('DOM column resize handle never reports a minimum above its maximum', () => {
  const env = setup()
  const columns = [{ id: 'a', label: 'Alpha', size: 16, maxSize: 16 }, { id: 'b', label: 'Beta', size: 100 }]
  const { connection, headers } = mountGrid(env, { columns })
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  assert.equal(handle.getAttribute('aria-valuemax'), '16')
  assert.equal(handle.getAttribute('aria-valuemin'), '16', 'a maximum below the default minimum bounds the minimum')
  connection.disconnect()
})

test('DOM column resize keys follow the ADR: arrows, Shift, Home, End and Escape', () => {
  const env = setup()
  const proposals = []
  const { connection, headers } = mountGrid(env, { onColumnSizesChange: (state) => proposals.push(state.values.a) })
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a', step: 8 })
  const press = (key, init = {}) => handle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  assert.equal(handle.getAttribute('role'), 'separator')
  assert.equal(handle.getAttribute('aria-valuemin'), '40')
  assert.equal(handle.getAttribute('aria-valuemax'), '400')
  assert.equal(handle.getAttribute('aria-valuenow'), '100')
  press('ArrowRight')
  assert.equal(connection.getColumnSizeState().values.a, 108)
  press('ArrowLeft', { shiftKey: true })
  assert.equal(connection.getColumnSizeState().values.a, 76, 'Shift moves four steps')
  press('Home')
  assert.equal(connection.getColumnSizeState().values.a, 40)
  assert.equal(handle.getAttribute('aria-valuenow'), '40')
  press('End')
  assert.equal(connection.getColumnSizeState().values.a, 400)
  press('ArrowRight')
  assert.equal(connection.getColumnSizeState().values.a, 400, 'a size never passes the maximum')

  // Escape during a drag puts the column back where the drag began.
  const before = connection.getColumnSizeState().values.a
  handle.dispatchEvent(new env.window.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 100, bubbles: true }))
  env.window.dispatchEvent(new env.window.PointerEvent('pointermove', { pointerId: 1, clientX: 60 }))
  assert.equal(connection.getColumnSizeState().values.a, before - 40)
  press('Escape')
  assert.equal(connection.getColumnSizeState().values.a, before)
  env.window.dispatchEvent(new env.window.PointerEvent('pointermove', { pointerId: 1, clientX: 20 }))
  assert.equal(connection.getColumnSizeState().values.a, before, 'a cancelled drag emits nothing further')
  connection.disconnect()
})

test('DOM column resize mirrors the arrows and the pointer delta in right-to-left layout', () => {
  const env = setup()
  const { connection, root, headers } = mountGrid(env)
  root.style.direction = 'rtl'
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a', step: 8 })
  const press = (key) => handle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }))
  assert.equal(env.window.getComputedStyle(handle).direction, 'rtl')
  press('ArrowLeft')
  assert.equal(connection.getColumnSizeState().values.a, 108, 'the arrow that points away from the inline start widens')
  press('ArrowRight')
  assert.equal(connection.getColumnSizeState().values.a, 100)
  handle.dispatchEvent(new env.window.PointerEvent('pointerdown', { button: 0, pointerId: 1, clientX: 300, bubbles: true }))
  env.window.dispatchEvent(new env.window.PointerEvent('pointermove', { pointerId: 1, clientX: 280 }))
  assert.equal(connection.getColumnSizeState().values.a, 120, 'dragging toward the inline start widens in right-to-left')
  env.window.dispatchEvent(new env.window.PointerEvent('pointerup', { pointerId: 1 }))
  connection.disconnect()
})

test('DOM column autosize fits the header and rendered cells on Enter and double click', () => {
  const env = setup()
  const { connection, headers, cells } = mountGrid(env)
  const widths = new Map([[headers.get('a'), 70], [cells.get('a'), 150]])
  const range = {
    selectNode(node) { this.node = node },
    getBoundingClientRect() {
      const owner = this.node.parentElement
      const width = widths.get(owner) ?? 0
      return this.node.nodeType === 3 ? { left: 0, right: width, width } : { left: 0, right: 0, width: 0 }
    },
  }
  env.window.document.createRange = () => ({ ...range, selectNode(node) { range.node = node }, getBoundingClientRect: () => range.getBoundingClientRect() })
  for (const element of [...widths.keys()]) element.textContent = 'text'
  const handle = env.window.document.createElement('div')
  headers.get('a').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a' })
  handle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  assert.equal(connection.getColumnSizeState().values.a, 150, 'the widest rendered cell sets the size')
  widths.set(cells.get('a'), 20)
  handle.dispatchEvent(new env.window.MouseEvent('dblclick', { bubbles: true }))
  assert.equal(connection.getColumnSizeState().values.a, 70, 'a double click refits')
  connection.disconnect()
})

test('DOM columns that do not opt in to autosize ignore Enter and double click', () => {
  const env = setup()
  const { connection, headers } = mountGrid(env)
  const handle = env.window.document.createElement('div')
  headers.get('b').append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'b' })
  handle.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  handle.dispatchEvent(new env.window.MouseEvent('dblclick', { bubbles: true }))
  assert.equal(connection.getColumnSizeState().values.b, undefined)
  connection.disconnect()
})

test('DOM pinned columns project attributes, offsets and scrolled edges from one frame-throttled listener', () => {
  const env = setup()
  const columnState = { order: ['a', 'b', 'c', 'd'], hidden: [], pinnedStart: ['a', 'b'], pinnedEnd: ['d'] }
  const { connection, root, viewport, headers, cells } = mountGrid(env, { initialValues: { columnState } })
  assert.equal(env.scrolls.size, 1, 'one scroll listener serves every pinned column')
  assert.equal(cells.get('a').getAttribute('data-pinned'), 'start')
  assert.equal(cells.get('a').hasAttribute('data-pin-edge'), false)
  assert.equal(cells.get('b').getAttribute('data-pin-edge'), 'start')
  assert.equal(cells.get('c').hasAttribute('data-pinned'), false)
  assert.equal(cells.get('d').getAttribute('data-pinned'), 'end')
  assert.equal(cells.get('d').getAttribute('data-pin-edge'), 'end')
  assert.equal(headers.get('b').getAttribute('data-pin-edge'), 'start')
  const offsetOf = (columnID) => {
    const name = /var\((--sectile-column-offset-\d+)\)/.exec(cells.get(columnID).style.getPropertyValue('--sectile-pin-offset'))[1]
    return property(root, name)
  }
  assert.equal(offsetOf('a'), '0px')
  assert.equal(offsetOf('b'), '100px')
  assert.equal(offsetOf('d'), '0px')

  Object.defineProperty(viewport, 'scrollWidth', { configurable: true, value: 1200 })
  Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 800 })
  env.flush()
  assert.equal(root.hasAttribute('data-scrolled-start'), false)
  assert.equal(root.hasAttribute('data-scrolled-end'), true)
  viewport.scrollLeft = 150
  for (let burst = 0; burst < 20; burst++) viewport.dispatchEvent(new env.window.Event('scroll'))
  assert.equal(env.frames.size, 1, 'a burst of scroll events schedules one frame')
  env.flush()
  assert.equal(root.hasAttribute('data-scrolled-start'), true)
  assert.equal(root.hasAttribute('data-scrolled-end'), true)
  viewport.scrollLeft = 400
  viewport.dispatchEvent(new env.window.Event('scroll'))
  env.flush()
  assert.equal(root.hasAttribute('data-scrolled-end'), false, 'the end edge clears at the far end')
  viewport.scrollLeft = -400
  viewport.dispatchEvent(new env.window.Event('scroll'))
  env.flush()
  assert.equal(root.hasAttribute('data-scrolled-start'), true, 'right-to-left scroll offsets are logical')

  viewport.dispatchEvent(new env.window.Event('scroll'))
  connection.disconnect()
  assert.equal(env.scrolls.size, 0, 'disconnect removes the scroll listener')
  assert.equal(env.frames.size, 0, 'disconnect cancels the pending frame')
  assert.equal(root.hasAttribute('data-scrolled-start'), false)
})

test('DOM layout holds a scroll listener only while a column is pinned and an observer only while one grows', () => {
  const env = setup()
  const plain = schema.map((column) => ({ ...column, grow: undefined, size: column.size ?? 100 }))
  const { connection } = mountGrid(env, { columns: plain })
  assert.equal(env.scrolls.size, 0)
  assert.equal(env.observers.size, 0)
  const pinned = connection.controller.dispatch({ type: 'pin-column', columnID: 'a', region: 'start' })
  assert.equal(pinned.ok, true)
  connection.refresh(false)
  assert.equal(env.scrolls.size, 1)
  connection.controller.dispatch({ type: 'pin-column', columnID: 'a', region: 'center' })
  connection.refresh(false)
  assert.equal(env.scrolls.size, 0, 'the listener goes when the last pin goes')
  connection.disconnect()

  const growing = mountGrid(env)
  assert.equal(env.observers.size, 1, 'one observer serves a growing column')
  growing.connection.disconnect()
  assert.equal(env.observers.size, 0)
})

test('DOM column reorder moves a header with Alt and the arrow, Home and End keys and announces it', async () => {
  const env = setup()
  const { connection, headers, viewport } = mountGrid(env, {
    liveRegion: {
      message: () => null,
      columnMoved: ({ label, position, count }) => `${label} ${position}/${count}`,
      throttleMs: 0,
    },
  })
  const release = []
  const menu = env.window.document.createElement('button')
  menu.textContent = 'Move earlier'
  headers.get('a').append(menu)
  for (const [columnID, header] of headers) {
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  assert.match(headers.get('a').getAttribute('aria-keyshortcuts'), /Alt\+ArrowLeft Alt\+ArrowRight Alt\+Home Alt\+End/)
  assert.equal(headers.get('a').getAttribute('tabindex'), '0', 'a reorderable header takes the keyboard')
  const order = () => {
    const { start, center, end } = connection.getProjection().columns
    return [...start, ...center, ...end].join('')
  }
  const press = (columnID, key) => {
    headers.get(columnID).focus()
    return headers.get(columnID).dispatchEvent(new env.window.KeyboardEvent('keydown', { key, altKey: true, bubbles: true, cancelable: true }))
  }
  assert.equal(order(), 'abcd')
  assert.equal(press('a', 'ArrowRight'), false, 'the key is consumed')
  assert.equal(order(), 'bacd')
  const status = viewport.querySelector('[role="status"]')
  assert.ok(status !== null, 'a polite region follows the root')
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(status.textContent, 'Alpha 2/4')
  assert.equal(press('a', 'End'), false)
  assert.equal(order(), 'bcda')
  press('a', 'ArrowLeft')
  assert.equal(order(), 'bcad')
  press('a', 'Home')
  assert.equal(order(), 'abcd')
  press('a', 'ArrowLeft')
  assert.equal(order(), 'abcd', 'a move past the first column changes nothing')
  assert.equal(env.window.document.activeElement, headers.get('a'), 'focus stays on the header')
  await new Promise((resolve) => setTimeout(resolve, 10))
  assert.equal(status.textContent, 'Alpha 1/4', 'the last move is the one read out; a no-op move is silent')
  for (const dispose of release) dispose()
  assert.equal(headers.get('a').hasAttribute('aria-keyshortcuts'), false)
  assert.equal(headers.get('a').hasAttribute('tabindex'), false, 'release removes the tab stop it added')
  connection.disconnect()
})

test('DOM column reorder swaps the arrows in right-to-left layout and ignores unmodified keys', () => {
  const env = setup()
  const { connection, headers, root } = mountGrid(env)
  root.style.direction = 'rtl'
  const dispose = connection.bindColumnReorder(headers.get('b'), { columnID: 'b' })
  const press = (key, init) => headers.get('b').dispatchEvent(new env.window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }))
  const order = () => [...connection.getProjection().columns.center].join('')
  assert.equal(press('ArrowLeft', {}), true, 'a plain arrow is not a reorder')
  assert.equal(order(), 'abcd')
  press('ArrowLeft', { altKey: true })
  assert.equal(order(), 'acbd', 'in right-to-left the left arrow moves toward the end')
  dispose()
  assert.equal(headers.get('b').hasAttribute('aria-keyshortcuts'), false)
  press('ArrowLeft', { altKey: true })
  assert.equal(order(), 'acbd', 'a released header no longer moves')
  connection.disconnect()
})

/** The first header that can move fetches the pointer drag. */
async function dragLoaded() {
  await import('../.verification-dist/tabular/bindings/column-drag.js')
  await new Promise((resolve) => setImmediate(resolve))
}

test('DOM column reorder answers the keyboard at once and fetches the pointer drag with the first header', async () => {
  const { window } = setup()
  // Another copy of the module, which has not fetched the drag yet.
  const { ColumnReorder } = await import('../.verification-dist/tabular/bindings/column-reorder.js?before-the-drag')
  const document = window.document
  const mount = () => {
    const root = document.createElement('div')
    document.body.append(root)
    const scope = new BindingScope()
    const moves = []
    const reorder = new ColumnReorder({
      root, scope, partitions: () => ({ start: [], center: ['a', 'b'], end: [] }), allows: () => true,
      move: (columnID, target) => { moves.push([columnID, target]); return true },
    })
    const headers = ['a', 'b'].map((columnID, index) => {
      const header = document.createElement('div')
      header.getBoundingClientRect = () => ({ left: index * 100, right: index * 100 + 100, top: 0, bottom: 40, width: 100, height: 40, x: index * 100, y: 0, toJSON: () => ({}) })
      root.append(header)
      return header
    })
    const release = headers.map((header, index) => reorder.bind(header, { columnID: 'ab'[index] }))
    const drag = () => {
      for (const [target, type, clientX] of [[headers[0], 'pointerdown', 50], [root, 'pointermove', 180], [root, 'pointerup', 180]]) {
        target.dispatchEvent(new window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
      }
    }
    return { root, scope, headers, release, moves, drag }
  }
  const [kept, released, gone] = [mount(), mount(), mount()]
  kept.headers[0].dispatchEvent(new window.KeyboardEvent('keydown', { key: 'End', altKey: true, bubbles: true, cancelable: true }))
  assert.deepEqual(kept.moves, [['a', 'end']], 'the keyboard waits for nothing')
  const items = ({ headers }) => headers.filter((header) => header.hasAttribute('data-reorder-id')).length
  assert.equal(items(kept), 0, 'no header is part of a drag yet')
  // These go before the drag arrives.
  for (const dispose of released.release) dispose()
  gone.scope.disconnect()
  await dragLoaded()
  assert.deepEqual([kept, released, gone].map(items), [2, 0, 0], 'every bound header joins the drag, and no other')
  kept.drag()
  assert.deepEqual(kept.moves, [['a', 'end'], ['a', 'end']], 'a drop past the last column moves the column there')
  for (const table of [released, gone]) {
    table.drag()
    assert.deepEqual(table.moves, [])
  }
  const next = mount()
  assert.equal(items(next), 2, 'the next table has the drag from the start')
  for (const { scope } of [kept, next]) scope.disconnect()
})

test('DOM column reorder drag marks the source, the gap and the root, and clears them on drop and on Escape', async () => {
  const env = setup()
  const { connection, headers, root } = mountGrid(env)
  const release = []
  let index = 0
  for (const [columnID, header] of headers) {
    const left = index++ * 100
    header.getBoundingClientRect = () => ({ left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40, x: left, y: 0, toJSON: () => ({}) })
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  await dragLoaded()
  const order = () => [...connection.getProjection().columns.center].join('')
  // The root holds the pointer capture once the press starts, so moves and the release target the root.
  const pointer = (type, clientX) => (type === 'pointerdown' ? headers.get('a') : root).dispatchEvent(new env.window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
  pointer('pointerdown', 50)
  pointer('pointermove', 260)
  assert.equal(headers.get('a').getAttribute('data-reorder-source'), 'pointer')
  assert.equal(root.hasAttribute('data-reorder-active'), true, 'the root says a drag is in progress')
  const marked = [...headers.values()].filter((header) => header.hasAttribute('data-reorder-drop'))
  assert.equal(marked.length, 1, 'one header marks the gap')
  assert.ok(['before', 'after'].includes(marked[0].getAttribute('data-reorder-drop')))
  assert.equal(marked[0].hasAttribute('data-reorder-drop-allowed'), false, 'an allowed gap carries no blocked mark')
  env.window.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  root.dispatchEvent(new env.window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  assert.equal(headers.get('a').hasAttribute('data-reorder-source'), false, 'Escape clears the source')
  assert.equal(root.hasAttribute('data-reorder-active'), false)
  assert.equal([...headers.values()].some((header) => header.hasAttribute('data-reorder-drop')), false)
  assert.equal(order(), 'abcd', 'a cancelled drag moves nothing')

  pointer('pointerdown', 50)
  pointer('pointermove', 260)
  pointer('pointerup', 260)
  assert.equal(root.hasAttribute('data-reorder-active'), false, 'a drop clears the drag')
  assert.equal([...headers.values()].some((header) => header.hasAttribute('data-reorder-source') || header.hasAttribute('data-reorder-drop')), false)
  assert.notEqual(order(), 'abcd', 'a drop moves the column')

  for (const dispose of release) dispose()
  connection.disconnect()
  assert.equal(root.hasAttribute('data-reorder-active'), false)
})

test('DOM column reorder drag marks a gap Tabular would refuse and leaves the order unchanged on drop', async () => {
  const env = setup()
  const columnState = { order: ['a', 'b', 'c', 'd'], hidden: [], pinnedStart: ['a'], pinnedEnd: [] }
  const { connection, headers, root } = mountGrid(env, { initialValues: { columnState } })
  const release = []
  let index = 0
  for (const [columnID, header] of headers) {
    const left = index++ * 100
    header.getBoundingClientRect = () => ({ left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40, x: left, y: 0, toJSON: () => ({}) })
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  await dragLoaded()
  const center = () => [...connection.getProjection().columns.center].join('')
  const pointer = (type, clientX) => (type === 'pointerdown' ? headers.get('d') : root).dispatchEvent(new env.window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
  pointer('pointerdown', 350)
  pointer('pointermove', 10)
  assert.equal(headers.get('a').getAttribute('data-reorder-drop'), 'before', 'the gap sits before the pinned column')
  assert.equal(headers.get('a').getAttribute('data-reorder-drop-allowed'), 'false', 'a gap in an earlier pin region is marked as refused')
  pointer('pointerup', 10)
  assert.equal(center(), 'bcd', 'the refused drop moves nothing')
  assert.equal([...headers.values()].some((header) => header.hasAttribute('data-reorder-drop') || header.hasAttribute('data-reorder-drop-allowed')), false)

  pointer('pointerdown', 350)
  pointer('pointermove', 110)
  assert.equal(headers.get('b').getAttribute('data-reorder-drop'), 'before')
  assert.equal(headers.get('b').hasAttribute('data-reorder-drop-allowed'), false, 'a gap inside its own region is allowed')
  pointer('pointerup', 110)
  assert.equal(center(), 'dbc', 'the allowed drop moves the column')
  for (const dispose of release) dispose()
  connection.disconnect()
})

test('DOM column reorder drag lifts the column, opens the gap by moving the passed columns aside, and releases after the drop is rendered', async () => {
  const env = setup()
  const { connection, headers, cells, root } = mountGrid(env)
  root.getBoundingClientRect = () => ({ left: 0, right: 400, top: 0, bottom: 200, width: 400, height: 200, x: 0, y: 0, toJSON: () => ({}) })
  const release = []
  let index = 0
  for (const [columnID, header] of headers) {
    const left = index++ * 100
    header.getBoundingClientRect = () => ({ left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40, x: left, y: 0, toJSON: () => ({}) })
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  const pointer = (type, clientX) => (type === 'pointerdown' ? headers.get('a') : root).dispatchEvent(new env.window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
  const shifts = () => ['a', 'b', 'c', 'd'].map((id) => headers.get(id).getAttribute('data-reorder-shift') ?? '-').join('')
  const none = '----'
  await dragLoaded()
  pointer('pointerdown', 50)
  pointer('pointermove', 260)
  assert.equal(headers.get('a').hasAttribute('data-reorder-lifted'), true, 'the header is lifted')
  assert.equal(cells.get('a').hasAttribute('data-reorder-lifted'), true, 'so are the cells of its column')
  assert.equal(property(root, '--sectile-reorder-size'), '100px')
  assert.equal(property(headers.get('a'), '--sectile-reorder-dx'), '210px', 'the column follows the pointer from where it was pressed')
  assert.equal(property(cells.get('a'), '--sectile-reorder-dx'), '210px', 'its cells follow with it')
  assert.equal(property(root, '--sectile-reorder-dx'), '', 'a move never restyles the whole table')
  assert.equal(shifts(), '-leftleft-', 'the columns the gap passes move toward the start')
  assert.equal(cells.get('b').getAttribute('data-reorder-shift'), 'left', 'and so do their cells')
  pointer('pointermove', 2000)
  assert.equal(property(headers.get('a'), '--sectile-reorder-dx'), '300px', 'the lift stays inside the table')
  pointer('pointermove', 10)
  assert.equal(shifts(), none, 'a gap at the column itself moves nothing')
  pointer('pointermove', 260)
  pointer('pointerup', 260)
  assert.equal(headers.get('a').hasAttribute('data-reorder-lifted'), true, 'the lift stays until the new order is rendered')
  env.flush()
  assert.equal([...headers.values(), ...cells.values()].some((element) => element.hasAttribute('data-reorder-lifted') || element.hasAttribute('data-reorder-shift')), false)
  assert.equal([...headers.values(), ...cells.values()].some((element) => property(element, '--sectile-reorder-dx') !== ''), false)
  for (const dispose of release) dispose()
  connection.disconnect()
})

test('DOM column reorder drag keeps to the pointer and to the scrolled places while the table scrolls', async () => {
  const env = setup()
  const { connection, headers, root } = mountGrid(env, { initialValues: { columnState: { order: ['a', 'b', 'c', 'd'], hidden: [], pinnedStart: ['a'], pinnedEnd: [] } } })
  // The table moves with what scrolls it, except for the pinned column.
  let scrolled = 0
  const box = (left, width) => ({ left, right: left + width, top: 0, bottom: 40, width, height: 40, x: left, y: 0, toJSON: () => ({}) })
  root.getBoundingClientRect = () => box(-scrolled, 400)
  headers.get('b').parentElement.getBoundingClientRect = () => box(-scrolled, 400)
  const release = []
  let index = 0
  for (const [columnID, header] of headers) {
    const left = index++ * 100
    header.getBoundingClientRect = () => box(columnID === 'a' ? 0 : left - scrolled, 100)
    if (columnID === 'a') header.style.position = 'sticky'
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  const pointer = (type, clientX) => (type === 'pointerdown' ? headers.get('b') : root).dispatchEvent(new env.window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
  const drop = () => [...headers].filter(([, header]) => header.hasAttribute('data-reorder-drop')).map(([id, header]) => `${id} ${header.getAttribute('data-reorder-drop')}`)
  const scrollTo = (left) => { scrolled = left; root.dispatchEvent(new env.window.Event('scroll')) }
  await dragLoaded()
  pointer('pointerdown', 150)
  pointer('pointermove', 180)
  assert.equal(property(headers.get('b'), '--sectile-reorder-dx'), '30px')
  scrollTo(150)
  assert.equal(property(headers.get('b'), '--sectile-reorder-dx'), '180px', 'the column stays under the pointer')
  assert.deepEqual(drop(), ['d before'], 'the gap is where the pointer is now')
  // The pinned column has not moved, so the pointer at its middle is not on the column that scrolled behind it.
  pointer('pointermove', 40)
  assert.deepEqual(drop(), ['a before'])
  pointer('pointermove', 180)
  pointer('pointerup', 180)
  assert.equal([...connection.getProjection().columns.center].join(''), 'cbd')
  for (const dispose of release) dispose()
  connection.disconnect()
})

test('DOM column reorder drag judges header groups declared at creation before the first view', async () => {
  const env = setup()
  const headerNodes = [
    { kind: 'group', id: 'g', label: 'G', children: [{ kind: 'column', id: 'a-h', columnID: 'a' }, { kind: 'column', id: 'b-h', columnID: 'b' }] },
    { kind: 'column', id: 'c-h', columnID: 'c' },
    { kind: 'column', id: 'd-h', columnID: 'd' },
  ]
  const { connection, headers, root } = mountGrid(env, { headerNodes, view: false })
  assert.equal(connection.getSnapshot().tabular.state.acceptedViewState.kind, 'none', 'no view has arrived')
  const release = []
  let index = 0
  for (const [columnID, header] of headers) {
    const left = index++ * 100
    header.getBoundingClientRect = () => ({ left, right: left + 100, top: 0, bottom: 40, width: 100, height: 40, x: left, y: 0, toJSON: () => ({}) })
    release.push(connection.bindColumnReorder(header, { columnID }))
  }
  const pointer = (type, clientX) => (type === 'pointerdown' ? headers.get('d') : root).dispatchEvent(new env.window.PointerEvent(type, { button: 0, buttons: type === 'pointerup' ? 0 : 1, isPrimary: true, pointerId: 1, clientX, clientY: 10, bubbles: true, cancelable: true }))
  await dragLoaded()
  pointer('pointerdown', 350)
  pointer('pointermove', 110)
  assert.equal(headers.get('b').getAttribute('data-reorder-drop'), 'before', 'the gap sits inside the group')
  assert.equal(headers.get('b').getAttribute('data-reorder-drop-allowed'), 'false', 'Tabular refuses the drop, so the marker says so')
  pointer('pointerup', 110)
  assert.equal([...connection.getProjection().columns.center].join(''), 'abcd', 'the refused drop moves nothing')
  for (const dispose of release) dispose()
  connection.disconnect()
})

test('DOM span projection orders the visible columns once per partition object', () => {
  let walks = 0
  const counted = (ids) => Object.assign([...ids], { [Symbol.iterator]: function* () { walks += 1; yield* Array.prototype[Symbol.iterator].call(this) } })
  const columns = { start: counted(['a']), center: counted(['b', 'c']), end: counted(['d']) }
  const covered = new Map([['b', { owner: { rowID: 'r0' } }], ['c', { owner: { rowID: 'r0' } }]])
  const projection = { columns, spans: { count: 1, cells: new Map([['r1', covered]]) } }
  for (let call = 0; call < 5; call += 1) {
    assert.deepEqual(spannedColumnIDs(projection, 2, 2), ['b', 'c'])
    assert.deepEqual(omittedColumnRoom(projection, { rowID: 'r1', columnID: 'd' }, 4, 1), { before: ['c', 'b'], fill: true, through: ['a', 'b', 'c', 'd'] })
  }
  assert.equal(walks, 3, 'each partition is walked once however many cells ask')
})

test('DOM a merged row gives the free room to its first cell pinned to the end and the rest to its last one', () => {
  const columns = { start: ['a'], center: ['b', 'c'], end: ['x', 'y', 'z'] }
  const room = (covered, columnID, columnCount = 1) => {
    const cells = new Map([['r1', new Map(covered.map((id) => [id, { owner: { rowID: 'r0' } }]))]])
    const index = ['a', 'b', 'c', 'x', 'y', 'z'].indexOf(columnID) + 1
    return omittedColumnRoom({ columns, spans: { count: 1, cells } }, { rowID: 'r1', columnID }, index, columnCount)
  }
  assert.deepEqual(room(['b'], 'c'), { before: ['b'], fill: false, through: undefined }, 'a scrolling cell keeps the exact room')
  assert.deepEqual(room(['b'], 'x'), { before: [], fill: false, through: undefined }, 'a full row before the pinned cells leaves them alone')
  assert.deepEqual(room(['c'], 'x'), { before: ['c'], fill: true, through: undefined }, 'a definite margin would hold the cell back')
  assert.deepEqual(room(['c'], 'y'), { before: [], fill: false, through: undefined })
  assert.deepEqual(room(['c'], 'z'), { before: [], fill: false, through: ['a', 'b', 'c', 'x', 'y', 'z'] }, 'the last cell keeps what the row has beyond its columns')
  assert.deepEqual(room(['c', 'y'], 'z'), { before: ['y'], fill: false, through: ['a', 'b', 'c', 'x', 'y', 'z'] }, 'only one cell of a row takes the free room')
  assert.deepEqual(room(['c', 'x', 'z'], 'y'), { before: ['x', 'c'], fill: true, through: ['a', 'b', 'c', 'x', 'y'] }, 'a left-out last column is beyond the cell too')
  assert.deepEqual(room(['c'], 'x', 3), { before: ['c'], fill: true, through: ['a', 'b', 'c', 'x', 'y', 'z'] }, 'a cell that spans to the last column ends the row')
})

const slotsOf = (root) => Object.fromEntries(Array.from(root.style)
  .filter((name) => name.startsWith('--sectile-column-size-')).map((name) => [name, property(root, name)]))
const contextOf = (connection) => ({ profile: 'data-grid', snapshot: connection.getSnapshot(), projection: connection.getProjection() })
const statedSlots = (style) => Object.fromEntries(Array.from(style.matchAll(/(--sectile-column-size-\d+):([^;]+)/g), ([, name, value]) => [name, value]))

test('DOM a column keeps one number through hiding, moving and pinning, in the connection and in server markup', () => {
  const env = setup()
  const fixed = [{ id: 'a', size: 100 }, { id: 'b', size: 300 }, { id: 'c', size: 80 }, { id: 'd', size: 200 }]
  const { connection, root, cells } = mountGrid(env, { columns: fixed })
  const own = { '--sectile-column-size-0': '100px', '--sectile-column-size-1': '300px', '--sectile-column-size-2': '80px', '--sectile-column-size-3': '200px' }
  assert.deepEqual(slotsOf(root), own)
  const check = (step, expected) => {
    assert.deepEqual(slotsOf(root), expected, `${step}: the connection`)
    assert.deepEqual(statedSlots(getTabularGridRootAttributes(contextOf(connection)).style), expected, `${step}: the server`)
    for (const [columnID, slot] of [['b', 1], ['d', 3]]) {
      assert.equal(cells.get(columnID).style.getPropertyValue('inline-size'), `var(--sectile-column-size-${slot})`, `${step}: ${columnID}`)
      assert.equal(getTabularGridCellAttributes(contextOf(connection), { cell: { rowID: 'r1', columnID } }).style, `inline-size:var(--sectile-column-size-${slot});`)
    }
  }
  connection.handleEvent({ type: 'set-column-visibility', columnID: 'a', visible: false })
  const { '--sectile-column-size-0': _hidden, ...shown } = own
  check('hidden', shown)
  connection.handleEvent({ type: 'move-column', columnID: 'd', target: { before: 'b' } })
  check('moved', shown)
  connection.handleEvent({ type: 'set-column-visibility', columnID: 'a', visible: true })
  connection.handleEvent({ type: 'pin-column', columnID: 'c', region: 'start' })
  assert.equal(cells.get('c').getAttribute('data-pinned'), 'start')
  check('shown and pinned', own)
  connection.disconnect()
})

test('DOM a changed schema numbers the columns anew and the mounted cells follow', () => {
  const env = setup()
  const before = [{ id: 'a', size: 100 }, { id: 'b', size: 300 }]
  const after = [{ id: 'new', size: 60 }, ...before]
  const { connection, root, headers, cells } = mountGrid(env, { columns: before })
  assert.equal(connection.controller.requestView().ok, true)
  const next = response(connection.controller, after)
  assert.equal(connection.synchronizeView({ ...next, viewRevision: 2, columnSchema: { ...next.columnSchema, revision: 1 } }).ok, true)
  assert.deepEqual(slotsOf(root), { '--sectile-column-size-0': '60px', '--sectile-column-size-1': '100px', '--sectile-column-size-2': '300px' })
  for (const [columnID, slot] of [['a', 1], ['b', 2]]) {
    for (const element of [headers.get(columnID), cells.get(columnID)]) assert.equal(element.style.getPropertyValue('inline-size'), `var(--sectile-column-size-${slot})`)
  }
  connection.disconnect()
})

test('DOM server markup states the column sizes the connection starts with', () => {
  const env = setup()
  const { connection, root } = mountGrid(env, { defaultColumnSizes: { a: 150 } })
  const slot = '--sectile-column-size-0'
  assert.equal(property(root, slot), '150px')
  assert.equal(statedSlots(getTabularGridRootAttributes(contextOf(connection), { a: 150 }).style)[slot], '150px')
  assert.equal(statedSlots(getTabularGridRootAttributes(contextOf(connection)).style)[slot], '100px')
  connection.disconnect()
})

const mixedHeaders = [
  { kind: 'column', id: 'h:a', columnID: 'a' },
  { kind: 'group', id: 'bc', children: [{ kind: 'column', id: 'h:b', columnID: 'b' }, { kind: 'column', id: 'h:c', columnID: 'c' }] },
  { kind: 'column', id: 'h:d', columnID: 'd' },
]

/** A view of `columns` under `headers`, for a connection of either kind. */
function groupedResponse(controller, columns, headers) {
  const source = createClientTabularSource({
    records, columnSchema: { revision: 0, columns, headers }, getRowID: (record) => record.id, getValue: (record, columnID) => record[columnID],
  })
  const snapshot = controller.getSnapshot()
  const result = resolveClientTabularRequest(source, (snapshot.tabular ?? snapshot).state.requestState.pendingRequest)
  assert.equal(result.ok, true)
  return result.value
}

test('DOM DataGrid places a header by its column, depth and span, the same in server markup', () => {
  const env = setup()
  const { window } = env
  const root = window.document.createElement('div')
  const header = window.document.createElement('div')
  header.setAttribute('data-part', 'header')
  root.append(header)
  window.document.body.append(root)
  const fixed = [{ id: 'a', size: 100 }, { id: 'b', size: 300 }, { id: 'c', size: 80 }, { id: 'd', size: 200 }]
  const connection = createDataGrid({ columns: fixed, headers: mixedHeaders, root })
  const elements = new Map([['a', { columnID: 'a' }], ['bc', { headerNodeID: 'bc' }], ['b', { columnID: 'b' }], ['c', { columnID: 'c' }], ['d', { columnID: 'd' }]].map(([name, reference]) => {
    const element = window.document.createElement('div')
    header.append(element)
    connection.setColumnHeaderAttributes(element, reference)
    return [name, { element, reference }]
  }))
  assert.equal(header.style.getPropertyValue('grid-template-columns'), '', 'without a view there is no schema to place a header by')
  assert.equal(connection.synchronizeView(groupedResponse(connection.controller, fixed, mixedHeaders)).ok, true)
  const placed = (name) => ['grid-column', 'grid-row'].map((property) => elements.get(name).element.style.getPropertyValue(property))
  const check = (step, expected, tracks) => {
    for (const [name, placement] of Object.entries(expected)) {
      assert.deepEqual(placed(name), placement, `${step}: ${name}`)
      const { style } = getTabularGridColumnHeaderAttributes(contextOf(connection), elements.get(name).reference)
      assert.ok(style.endsWith(`grid-column:${placement[0]};grid-row:${placement[1]};`), `${step}: the server places ${name}`)
    }
    const stated = tracks.map((slot) => `var(--sectile-column-size-${slot})`).join(' ')
    assert.equal(header.style.getPropertyValue('grid-template-columns'), stated, step)
    assert.equal(getTabularGridHeaderAttributes(contextOf(connection)).style, `grid-template-columns:${stated};`)
  }
  check('at rest', { a: ['1 / span 1', '1 / span 2'], bc: ['2 / span 2', '1 / span 1'], b: ['2 / span 1', '2 / span 1'], c: ['3 / span 1', '2 / span 1'], d: ['4 / span 1', '1 / span 2'] }, [0, 1, 2, 3])
  assert.equal(elements.get('a').element.hasAttribute('data-first-column'), true)
  assert.equal(elements.get('b').element.hasAttribute('data-first-column'), false, 'the first header of the second row is not in the first column')
  connection.handleEvent({ type: 'set-column-visibility', columnID: 'a', visible: false })
  check('hidden', { bc: ['1 / span 2', '1 / span 1'], b: ['1 / span 1', '2 / span 1'], d: ['3 / span 1', '1 / span 2'] }, [1, 2, 3])
  assert.equal(elements.get('b').element.hasAttribute('data-first-column'), true)
  connection.disconnect()
})

test('DOM a header group and a merged cell pinned to the end stick by their last column', () => {
  for (const create of [createDataGrid, createDataTable]) {
    const env = setup()
    const { window } = env
    const table = create === createDataTable
    const root = window.document.createElement(table ? 'table' : 'div')
    window.document.body.append(root)
    const pinned = [{ id: 'a', size: 100 }, { id: 'd', size: 200 }, { id: 'b', size: 300, initialPin: 'end' }, { id: 'c', size: 80, initialPin: 'end' }]
    const connection = create({ columns: pinned, headers: mixedHeaders, ...(table ? { table: root } : { root }) })
    const group = window.document.createElement(table ? 'th' : 'div')
    root.append(group)
    // It mounts before the view that says where its columns are pinned.
    if (table) connection.setHeaderCellAttributes(group, { headerNodeID: 'bc' })
    else connection.setColumnHeaderAttributes(group, { headerNodeID: 'bc' })
    assert.equal(connection.synchronizeView(groupedResponse(connection.controller, pinned, mixedHeaders)).ok, true)
    assert.equal(group.getAttribute('data-pinned'), 'end', `${create.name} projects the header again`)
    assert.equal(property(root, /var\((.+)\)/.exec(group.style.getPropertyValue('--sectile-pin-offset'))[1]), '0px', `${create.name} reaches the edge`)
    connection.disconnect()
  }
})

test('DOM DataTable states its column sizes and columns in server markup as the connection writes them', () => {
  const env = setup()
  const { window } = env
  const table = window.document.createElement('table')
  window.document.body.append(table)
  const sized = [{ id: 'x', size: 100 }, { id: 'y', size: 60 }]
  const connection = createDataTable({ columns: sized, table, defaultColumnSizes: { y: 90 } })
  assert.equal(connection.synchronizeView(response(connection.controller, sized)).ok, true)
  const stated = getDataTableRootAttributes(connection.getSnapshot(), { columns: connection.getProjection().columns, columnSizes: { y: 90 } })
  assert.equal(stated['data-column-sizing'], '')
  assert.deepEqual(statedSlots(stated.style), slotsOf(table))
  assert.match(stated.style, /--sectile-columns-size:190px;/)
  assert.equal(property(table, '--sectile-columns-size'), '190px')
  assert.deepEqual(getDataTableColumnAttributes(connection.getSnapshot(), { columnID: 'y' }), { 'data-column-id': 'y', style: 'inline-size:var(--sectile-column-size-1);' })
  assert.equal('style' in getDataTableRootAttributes(connection.getSnapshot()), false, 'without a layout the attributes state no size')
  connection.disconnect()
})

test('DOM DataTable with a column that grows is as wide as its columns may be', () => {
  const env = setup()
  const sizeOf = (columns, defaultColumnSizes) => {
    const table = env.window.document.createElement('table')
    env.window.document.body.append(table)
    const connection = createDataTable({ columns, table, ...(defaultColumnSizes === undefined ? {} : { defaultColumnSizes }) })
    assert.equal(connection.synchronizeView(response(connection.controller, columns)).ok, true)
    const written = property(table, '--sectile-columns-size')
    const stated = getDataTableRootAttributes(connection.getSnapshot(), { columns: connection.getProjection().columns, columnSizes: defaultColumnSizes })
    connection.disconnect()
    assert.equal(/--sectile-columns-size:([^;]+)/.exec(stated.style)[1], written, 'the server states the same')
    return written
  }
  const open = [{ id: 'x', size: 100 }, { id: 'y', minSize: 120, grow: 1 }]
  assert.equal(sizeOf(open), 'max(220px, 100%)', 'it fills its container and never squeezes a column')
  assert.equal(sizeOf([open[0], { ...open[1], maxSize: 250 }]), 'clamp(220px, 100%, 350px)', 'a column at its maximum does not stretch the others')
})

test('DOM DataTable resizes and pins through the same layout without touching cells', () => {
  const env = setup()
  const { window } = env
  const table = window.document.createElement('table')
  window.document.body.append(table)
  const viewport = window.document.createElement('div')
  viewport.append(table)
  window.document.body.append(viewport)
  const connection = createDataTable({
    columns: schema, table, viewport,
    initialValues: { columnState: { order: ['a', 'b', 'c', 'd'], hidden: [], pinnedStart: ['a'], pinnedEnd: [] } },
  })
  assert.equal(connection.synchronizeView(response(connection.controller)).ok, true)
  const header = window.document.createElement('th')
  const cell = window.document.createElement('td')
  connection.setHeaderCellAttributes(header, { columnID: 'a' })
  assert.equal(connection.registerCell(cell, { cell: { rowID: 'r1', columnID: 'a' } }).ok, true)
  assert.equal(header.getAttribute('data-pinned'), 'start')
  assert.equal(cell.getAttribute('data-pin-edge'), 'start')
  const writes = []
  const set = cell.style.setProperty
  cell.style.setProperty = (...args) => { writes.push(args); return set.apply(cell.style, args) }
  const handle = window.document.createElement('div')
  header.append(handle)
  connection.bindColumnResizeHandle(handle, { columnID: 'a', step: 10 })
  handle.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true }))
  assert.equal(connection.getColumnSizeState().values.a, 110)
  assert.equal(writes.length, 0)
  connection.disconnect()
  assert.equal(env.scrolls.size, 0)
})
