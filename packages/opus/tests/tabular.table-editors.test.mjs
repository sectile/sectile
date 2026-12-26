import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table-editors' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, HTMLSelectElement: window.HTMLSelectElement, HTMLTextAreaElement: window.HTMLTextAreaElement,
  SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent, FocusEvent: window.FocusEvent,
  MutationObserver: window.MutationObserver, HTMLTableCellElement: window.HTMLTableCellElement,
  HTMLTableElement: window.HTMLTableElement, HTMLTableRowElement: window.HTMLTableRowElement,
  HTMLTableSectionElement: window.HTMLTableSectionElement, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, nextTick } = await import('vue')
const {
  TabularCheckboxEditor, TabularDateEditor, TabularNumberEditor, TabularSelectEditor, TabularTextEditor,
  createDataTableComponents, useDataTable,
} = await import('@sectile/opus')

const settle = (ms = 30) => new Promise(resolve => setTimeout(resolve, ms))
const columns = [
  { id: 'name', capabilities: ['edit'] },
  { id: 'score', capabilities: ['edit'] },
  { id: 'due', capabilities: ['edit'] },
  { id: 'status', capabilities: ['edit'] },
  { id: 'done', capabilities: ['edit'] },
]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1, due: '2026-01-02', status: 'open', done: false } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

/** Mounts one editor in a cell of a DataTable Provider and returns the container and the committed changes. */
async function mountEditor(t, editor, props) {
  const committed = []
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    setup() {
      const table = useDataTable({
        source: response,
        commitValue: ({ changes }) => { committed.push(...changes) },
      })
      const pending = table.getSnapshot().state.requestState.pendingRequest
      assert.equal(table.synchronizeView(response(pending)).ok, true)
      const DataTable = createDataTableComponents(table)
      return () => h(DataTable.Provider, null, () => h(DataTable.Root, { 'aria-label': 'Tasks' }, () => h(DataTable.Body, null, {
        default: () => h(DataTable.Cell, { column: props.column, rowID: 'a' }, () => h(editor, props)),
      })))
    },
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await settle()
  return { container, committed }
}

const enter = element => element.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))

test('the text editor of a DataTable commits its value through commit-values', async t => {
  const { container, committed } = await mountEditor(t, TabularTextEditor, { column: 'name', 'aria-label': 'Name' })
  const input = container.querySelector('input.opus-tabular-editor')
  assert.notEqual(input, null)
  assert.equal(container.querySelector('[data-part="editor-error"]'), null, 'a table has no editor error part')
  input.value = 'Beta'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  enter(input)
  await nextTick()
  assert.deepEqual(committed.map(change => [change.cell.rowID, change.cell.columnID, change.value]), [['a', 'name', 'Beta']])
})

test('the number editor of a DataTable commits a parsed number', async t => {
  const { container, committed } = await mountEditor(t, TabularNumberEditor, { column: 'score', 'aria-label': 'Score', min: 0, max: 10 })
  const input = container.querySelector('input.opus-tabular-editor--number')
  assert.notEqual(input, null)
  input.value = '7'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  enter(input)
  await nextTick()
  assert.deepEqual(committed.map(change => [change.cell.columnID, change.value]), [['score', 7]])
})

test('the arrow keys of the number editor step from the typed number with all its decimals and stop at the bounds', async t => {
  const { container, committed } = await mountEditor(t, TabularNumberEditor, { column: 'score', 'aria-label': 'Score', step: 0.1, min: -1, max: 2 })
  const input = container.querySelector('input.opus-tabular-editor--number')
  const press = (text, key) => {
    input.value = text
    const event = new window.KeyboardEvent('keydown', { key, bubbles: true, cancelable: true })
    input.dispatchEvent(event)
    return [input.value, event.defaultPrevented]
  }
  assert.deepEqual(press('1.25', 'ArrowUp'), ['1.35', true])
  assert.deepEqual(press('0.3', 'ArrowDown'), ['0.2', true])
  assert.deepEqual(press('', 'ArrowUp'), ['0.1', true])
  assert.deepEqual(press('1.95', 'ArrowUp'), ['2', true])
  assert.deepEqual(press('2', 'ArrowUp'), ['2', true], 'at the bound the key does nothing')
  assert.deepEqual(press('many', 'ArrowUp'), ['many', false], 'a text that is no number is left alone')
  press('1.95', 'ArrowUp')
  enter(input)
  await nextTick()
  assert.deepEqual(committed.map(change => change.value), [2])
})

test('the select editor of a DataTable commits the chosen option', async t => {
  const options = [{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }]
  const { container, committed } = await mountEditor(t, TabularSelectEditor, { column: 'status', 'aria-label': 'Status', options })
  const select = container.querySelector('select.opus-tabular-editor--select')
  assert.notEqual(select, null)
  select.value = 'done'
  select.dispatchEvent(new window.Event('change', { bubbles: true }))
  await nextTick()
  assert.deepEqual(committed.map(change => [change.cell.columnID, change.value]), [['status', 'done']])
})

test('the checkbox editor of a DataTable commits each toggle', async t => {
  const { container, committed } = await mountEditor(t, TabularCheckboxEditor, { column: 'done', 'aria-label': 'Done' })
  const input = container.querySelector('input[type="checkbox"]')
  assert.notEqual(input, null)
  input.click()
  await nextTick()
  assert.deepEqual(committed.map(change => [change.cell.columnID, change.value]), [['done', true]])
})

test('the date editor of a DataTable commits an entered date', async t => {
  const { container, committed } = await mountEditor(t, TabularDateEditor, { column: 'due', 'aria-label': 'Due' })
  const input = container.querySelector('input.opus-tabular-editor--date')
  assert.notEqual(input, null)
  input.value = '2026-02-03'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  enter(input)
  await nextTick()
  assert.deepEqual(committed.map(change => [change.cell.columnID, change.value]), [['due', '2026-02-03']])
})

test('the date editor reads the first years as they are written, also in its bounds', async t => {
  for (const [text, max, expected] of [['0050-01-01', undefined, ['0050-01-01']], ['0200-01-01', '0050-12-31', []], ['2026-02-30', undefined, []]]) {
    const { container, committed } = await mountEditor(t, TabularDateEditor, { column: 'due', 'aria-label': 'Due', ...(max === undefined ? {} : { max }) })
    const input = container.querySelector('input.opus-tabular-editor--date')
    input.value = text
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
    enter(input)
    await nextTick()
    assert.deepEqual(committed.map(change => change.value), expected, text)
  }
})

test('every editor of a DataTable is a tab stop, because a table has no cursor that moves focus into it', async t => {
  const options = [{ value: 'open', label: 'Open' }, { value: 'done', label: 'Done' }]
  const cases = [
    [TabularTextEditor, { column: 'name', 'aria-label': 'Name' }, 'input.opus-tabular-editor'],
    [TabularNumberEditor, { column: 'score', 'aria-label': 'Score' }, 'input.opus-tabular-editor--number'],
    [TabularSelectEditor, { column: 'status', 'aria-label': 'Status', options }, 'select.opus-tabular-editor--select'],
    [TabularCheckboxEditor, { column: 'done', 'aria-label': 'Done' }, 'input[type="checkbox"]'],
    [TabularDateEditor, { column: 'due', 'aria-label': 'Due' }, 'input.opus-tabular-editor--date'],
  ]
  for (const [editor, props, selector] of cases) {
    const { container } = await mountEditor(t, editor, props)
    for (const control of container.querySelectorAll(`${selector}, .opus-tabular-editor__picker`)) {
      assert.notEqual(control.getAttribute('tabindex'), '-1', `${selector} must stay reachable with Tab`)
    }
    assert.notEqual(container.querySelector(selector), null)
  }
})
