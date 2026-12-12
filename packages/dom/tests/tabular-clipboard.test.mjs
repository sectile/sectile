import assert from 'node:assert/strict'
import test from 'node:test'
import { Window } from 'happy-dom'
import { createDataGrid } from '../.verification-dist/tabular/data-grid.js'
import { createTabularViewResponse } from '@sectile/tabular/source'

const columns = [
  { id: 'name', label: 'Name', capabilities: ['edit'] },
  { id: 'score', label: 'Score', capabilities: ['edit'] },
  { id: 'note', label: 'Note' },
  { id: 'tail', label: 'Tail', capabilities: ['edit'] },
]
const rows = () => Array.from({ length: 4 }, (_, index) => ({
  kind: 'leaf', id: `r${index + 1}`, cells: { name: `N${index + 1}`, score: index + 1, note: `n${index + 1}`, tail: `t${index + 1}` },
}))
const cell = (rowID, columnID = 'name') => ({ rowID, columnID })
const stateOf = (connection) => connection.getSnapshot().tabular.state

function grid(options = {}) {
  const window = new Window()
  const document = window.document
  const root = document.createElement('div')
  const outside = document.createElement('button')
  document.body.append(root, outside)
  const log = { copies: [], pastes: [], errors: [], commands: [] }
  const connection = createDataGrid({
    columns,
    root,
    cellSelection: true,
    clipboard: {
      onCopy: (result) => log.copies.push(result),
      onPaste: (result) => log.pastes.push(result),
      onError: (failure) => log.errors.push(failure),
    },
    onCommand: (command) => log.commands.push(command),
    ...options,
  })
  const request = stateOf(connection).requestState.pendingRequest
  assert.equal(connection.synchronizeView(createTabularViewResponse(request, { columns, rows: rows() })).ok, true)
  const cells = new Map()
  for (const row of ['r1', 'r2', 'r3', 'r4']) {
    for (const column of columns) {
      const element = document.createElement('div')
      root.append(element)
      assert.equal(connection.registerCell(element, { cell: cell(row, column.id) }).ok, true)
      cells.set(`${row}/${column.id}`, element)
    }
  }
  return { window, document, root, outside, connection, cells, log }
}

const key = (window, init) => new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, ...init })

function clipboardEvent(window, type, data) {
  const event = new window.Event(type, { bubbles: true, cancelable: true })
  Object.defineProperty(event, 'clipboardData', { value: data })
  return event
}

const dataTransfer = (initial = {}) => {
  const store = { ...initial }
  return {
    store,
    getData: (type) => store[type] ?? '',
    setData: (type, value) => { store[type] = value },
  }
}

const commits = (log) => log.commands.filter((command) => command.type === 'request-value-commit')

function select(ctx, from, to) {
  const { window, root, cells, connection } = ctx
  cells.get(`${from}/name`).focus()
  assert.equal(connection.handleEvent({ type: 'focus-cell', cell: cell(from) }), true)
  const rowsDown = Number(to.slice(1)) - Number(from.slice(1))
  for (let step = 0; step < rowsDown; step += 1) root.dispatchEvent(key(window, { key: 'ArrowDown', shiftKey: true }))
}

test('DOM range: Shift with an arrow extends the cell range, marks its cells, and a plain move clears it', () => {
  const ctx = grid({ selectionMode: 'none' })
  const { window, root, cells, connection } = ctx
  cells.get('r1/name').focus()
  assert.equal(connection.handleEvent({ type: 'focus-cell', cell: cell('r1') }), true)
  const down = key(window, { key: 'ArrowDown', shiftKey: true })
  root.dispatchEvent(down)
  assert.equal(down.defaultPrevented, true)
  root.dispatchEvent(key(window, { key: 'ArrowRight', shiftKey: true }))
  assert.deepEqual(connection.getProjection().cellRange.focus, cell('r2', 'score'))
  assert.deepEqual(connection.getSnapshot().cursor.current, cell('r1'), 'the cursor stays on the anchor')
  const marked = [...cells].filter(([, element]) => element.hasAttribute('data-in-range')).map(([name]) => name).sort()
  assert.deepEqual(marked, ['r1/name', 'r1/score', 'r2/name', 'r2/score'])
  assert.equal(cells.get('r1/name').getAttribute('aria-selected'), 'true', 'selection mode none: the range is the selection')
  assert.equal(cells.get('r3/name').getAttribute('aria-selected'), 'false')
  root.dispatchEvent(key(window, { key: 'ArrowRight' }))
  assert.equal(connection.getProjection().cellRange, null)
  assert.equal([...cells.values()].some((element) => element.hasAttribute('data-in-range')), false)
  connection.disconnect()
})

test('DOM range: without cellSelection Shift+Arrow keeps extending the row selection and no range exists', () => {
  const ctx = grid({ cellSelection: false })
  const { window, root, cells, connection } = ctx
  cells.get('r1/name').focus()
  connection.handleEvent({ type: 'focus-cell', cell: cell('r1') })
  root.dispatchEvent(key(window, { key: 'ArrowDown', shiftKey: true }))
  assert.equal(connection.getProjection().cellRange, null)
  assert.deepEqual(stateOf(connection).rowSelection.rowIDs, ['r1', 'r2'])
  assert.equal(cells.get('r1/name').hasAttribute('data-in-range'), false)
  connection.disconnect()
})

test('DOM copy: Ctrl+C serializes synchronously and writes one ClipboardItem in the same task', async () => {
  const ctx = grid()
  const { window, root, connection, log } = ctx
  const writes = []
  window.ClipboardItem = class { constructor(items) { this.items = items } }
  Object.defineProperty(window.navigator, 'clipboard', {
    configurable: true,
    value: { write: (items) => { writes.push(items); return Promise.resolve() }, read: () => { throw new Error('read must never be called') } },
  })
  select(ctx, 'r1', 'r2')
  root.dispatchEvent(key(window, { key: 'ArrowRight', shiftKey: true }))
  const copy = key(window, { key: 'c', ctrlKey: true })
  root.dispatchEvent(copy)
  assert.equal(writes.length, 1, 'written before the key handler returned')
  assert.equal(copy.defaultPrevented, true)
  assert.deepEqual(Object.keys(writes[0][0].items).sort(), ['text/html', 'text/plain'])
  assert.equal(await writes[0][0].items['text/plain'].text(), 'N1\t1\nN2\t2')
  assert.equal(await writes[0][0].items['text/html'].text(), '<table><tbody><tr><td>N1</td><td>1</td></tr><tr><td>N2</td><td>2</td></tr></tbody></table>')
  await Promise.resolve()
  assert.deepEqual(log.copies, [{ rows: 2, columns: 2, complete: true }])
  const meta = key(window, { key: 'c', metaKey: true })
  root.dispatchEvent(meta)
  assert.equal(writes.length, 2, 'Cmd+C works too')
  const plainC = key(window, { key: 'c' })
  root.dispatchEvent(plainC)
  assert.equal(writes.length, 2)
  connection.disconnect()
})

test('DOM copy: Ctrl+C leaves the key to the browser while text inside the grid is selected', () => {
  const ctx = grid()
  const { window, document, root, connection } = ctx
  const writes = []
  window.ClipboardItem = class { constructor(items) { this.items = items } }
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { write: (items) => { writes.push(items); return Promise.resolve() } } })
  select(ctx, 'r1', 'r2')
  const selected = { isCollapsed: false, anchorNode: root }
  document.getSelection = () => selected
  const copy = key(window, { key: 'c', ctrlKey: true })
  root.dispatchEvent(copy)
  assert.equal(writes.length, 0)
  assert.equal(copy.defaultPrevented, false)
  selected.isCollapsed = true
  root.dispatchEvent(key(window, { key: 'c', ctrlKey: true }))
  assert.equal(writes.length, 1, 'a collapsed selection copies the cells again')
  connection.disconnect()
})

test('DOM copy: without the async clipboard API the key is left alone and the copy event carries both formats', () => {
  const ctx = grid()
  const { window, document, root, outside, connection, cells, log } = ctx
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: undefined })
  select(ctx, 'r2', 'r3')
  const copyKey = key(window, { key: 'C', ctrlKey: true })
  root.dispatchEvent(copyKey)
  assert.equal(copyKey.defaultPrevented, false, 'the browser still fires its copy event')
  const data = dataTransfer()
  const event = clipboardEvent(window, 'copy', data)
  document.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  assert.equal(data.store['text/plain'], 'N2\nN3')
  assert.match(data.store['text/html'], /^<table>.*<td>N3<\/td>/u)
  assert.deepEqual(log.copies, [{ rows: 2, columns: 1, complete: true }])
  // Focus outside the grid: its copy is not the grid's.
  outside.focus()
  const foreign = dataTransfer()
  const other = clipboardEvent(window, 'copy', foreign)
  document.dispatchEvent(other)
  assert.equal(other.defaultPrevented, false)
  assert.deepEqual(foreign.store, {})
  // While editing, the editor owns copy.
  cells.get('r2/name').focus()
  assert.equal(connection.handleEvent({ type: 'begin-edit', cell: cell('r2') }), true)
  const editing = clipboardEvent(window, 'copy', dataTransfer())
  document.dispatchEvent(editing)
  assert.equal(editing.defaultPrevented, false)
  connection.disconnect()
})

test('DOM copy: a refused write falls back to execCommand copy and reports a failure when that too fails', async () => {
  const ctx = grid()
  const { window, document, root, connection, log } = ctx
  window.ClipboardItem = class { constructor(items) { this.items = items } }
  Object.defineProperty(window.navigator, 'clipboard', { configurable: true, value: { write: () => Promise.reject(new Error('NotAllowedError')) } })
  const executed = []
  document.execCommand = (name) => { executed.push(name); return false }
  select(ctx, 'r1', 'r1')
  root.dispatchEvent(key(window, { key: 'c', ctrlKey: true }))
  await new Promise((resolve) => setImmediate(resolve))
  assert.deepEqual(executed, ['copy'])
  assert.equal(log.errors.length, 1)
  assert.equal(log.errors[0].phase, 'copy')
  connection.disconnect()
})

test('DOM paste: a pasted matrix commits as one request from the range corner, clipping and skipping what cannot be written', () => {
  const ctx = grid()
  const { window, document, connection, log } = ctx
  select(ctx, 'r2', 'r2')
  const event = clipboardEvent(window, 'paste', dataTransfer({ 'text/plain': 'a\tb\tc\td\te\nf\tg\n1\t2\n3\t4\n5\t6' }))
  document.dispatchEvent(event)
  assert.equal(event.defaultPrevented, true)
  const requests = commits(log)
  assert.equal(requests.length, 1, 'one request for the whole paste')
  assert.deepEqual(requests[0].changes.map((change) => [change.cell.rowID, change.cell.columnID, change.value]), [
    ['r2', 'name', 'a'], ['r2', 'score', 'b'], ['r2', 'tail', 'd'],
    ['r3', 'name', 'f'], ['r3', 'score', 'g'],
    ['r4', 'name', '1'], ['r4', 'score', '2'],
  ])
  // Skipped: the read-only note column of r2. Clipped: the fifth field of row one, and the two rows below the last.
  assert.deepEqual(log.pastes, [{ changed: 7, skipped: 1, clipped: 1 + 2 + 2 }])
  assert.equal(stateOf(connection).commitCellCount, 7)
  connection.disconnect()
})

test('DOM paste: it starts at the top-left of a range, and falls back to an HTML table when the text is empty', () => {
  const ctx = grid()
  const { window, document, root, connection, log } = ctx
  select(ctx, 'r1', 'r3')
  root.dispatchEvent(key(window, { key: 'ArrowRight', shiftKey: true }))
  root.dispatchEvent(key(window, { key: 'ArrowUp', shiftKey: true }))
  assert.deepEqual(connection.getProjection().cellRange.anchor, cell('r1'))
  document.dispatchEvent(clipboardEvent(window, 'paste', dataTransfer({ 'text/html': '<table><tr><td>x</td><td>y</td></tr></table>' })))
  const requests = commits(log)
  assert.equal(requests.length, 1)
  assert.deepEqual(requests[0].changes.map((change) => [change.cell.rowID, change.cell.columnID, change.value]), [['r1', 'name', 'x'], ['r1', 'score', 'y']])
  connection.disconnect()
})

test('DOM paste: a paste over the commit ceiling fails whole with commit-ceiling-exceeded and writes nothing', () => {
  const ctx = grid({ limits: { maxCommitCells: 3 } })
  const { window, document, connection, log } = ctx
  select(ctx, 'r1', 'r1')
  document.dispatchEvent(clipboardEvent(window, 'paste', dataTransfer({ 'text/plain': 'a\tb\n1\t2' })))
  assert.equal(commits(log).length, 0)
  assert.equal(stateOf(connection).commitCellCount, 0)
  assert.equal(log.pastes.length, 0)
  assert.equal(log.errors.length, 1)
  assert.equal(log.errors[0].phase, 'paste')
  assert.equal(log.errors[0].error.code, 'commit-ceiling-exceeded')
  connection.disconnect()
})

test('DOM paste: maxPasteCells bounds the text read, and empty clipboards and foreign focus are left alone', () => {
  const ctx = grid({ clipboard: { maxPasteCells: 3, onPaste: () => {}, onError: (failure) => ctx.log.errors.push(failure) } })
  const { window, document, outside, connection, log } = ctx
  select(ctx, 'r1', 'r1')
  const big = clipboardEvent(window, 'paste', dataTransfer({ 'text/plain': 'a\tb\nc\td' }))
  document.dispatchEvent(big)
  assert.equal(big.defaultPrevented, true)
  assert.equal(log.errors[0].error.code, 'range-cell-ceiling-exceeded')
  assert.equal(commits(log).length, 0)
  const empty = clipboardEvent(window, 'paste', dataTransfer())
  document.dispatchEvent(empty)
  assert.equal(empty.defaultPrevented, false, 'nothing to paste leaves the event to the page')
  outside.focus()
  const foreign = clipboardEvent(window, 'paste', dataTransfer({ 'text/plain': 'x' }))
  document.dispatchEvent(foreign)
  assert.equal(foreign.defaultPrevented, false)
  connection.disconnect()
})

test('DOM clipboard: no option binds nothing, and disconnect removes every document listener and leaves no timer', () => {
  const adds = []
  const removes = []
  const spyOn = (document) => {
    const add = document.addEventListener.bind(document)
    const remove = document.removeEventListener.bind(document)
    document.addEventListener = (type, listener, ...rest) => { adds.push(type); add(type, listener, ...rest) }
    document.removeEventListener = (type, listener, ...rest) => { removes.push(type); remove(type, listener, ...rest) }
  }
  const window = new Window()
  const root = window.document.createElement('div')
  window.document.body.append(root)
  spyOn(window.document)
  const timers = []
  const setTimeoutBefore = window.setTimeout
  window.setTimeout = (...args) => { timers.push(args); return setTimeoutBefore.apply(window, args) }
  const connection = createDataGrid({ columns, root, cellSelection: true, clipboard: {} })
  const request = stateOf(connection).requestState.pendingRequest
  connection.synchronizeView(createTabularViewResponse(request, { columns, rows: rows() }))
  assert.deepEqual(adds.sort(), ['copy', 'paste'])
  connection.disconnect()
  assert.deepEqual(removes.sort(), ['copy', 'paste'])
  assert.equal(timers.length, 0)
  const event = clipboardEvent(window, 'paste', dataTransfer({ 'text/plain': 'x' }))
  window.document.dispatchEvent(event)
  assert.equal(event.defaultPrevented, false, 'a disconnected grid ignores paste')
  const copyOnly = new Window()
  const copyRoot = copyOnly.document.createElement('div')
  copyOnly.document.body.append(copyRoot)
  const copyAdds = []
  const original = copyOnly.document.addEventListener.bind(copyOnly.document)
  copyOnly.document.addEventListener = (type, ...rest) => { copyAdds.push(type); original(type, ...rest) }
  createDataGrid({ columns, root: copyRoot, clipboard: { paste: false } }).disconnect()
  assert.deepEqual(copyAdds, ['copy'])
})
