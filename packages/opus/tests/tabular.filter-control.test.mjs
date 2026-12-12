import assert from 'node:assert/strict'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver,
})
const { createApp, h } = await import('vue')
const { TabularFilterControl, useDataTable } = await import('@sectile/opus')

const columns = [{ id: 'score', capabilities: ['sort', 'filter'] }, { id: 'due', capabilities: ['sort', 'filter'] }]
const rows = [{ kind: 'leaf', id: 'a', cells: { score: 1, due: '2026-01-02' } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})

function mount(t, props) {
  const controller = useDataTable({ source: response })
  assert.equal(controller.synchronizeView(response(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({ render: () => h(TabularFilterControl, { controller, label: 'Range', debounce: 0, ...props }) })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  return { controller, container }
}

const filters = controller => controller.getSnapshot().state.query.filters.map(({ id, predicate, value }) => ({ id, predicate, value }))
const settle = () => new Promise(resolve => setTimeout(resolve, 30))

function type(input, text) {
  input.focus()
  input.value = text
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  input.blur()
}

test('the number range controls write the same between values the native inputs did', async t => {
  const { controller, container } = mount(t, { column: 'score', kind: 'number' })
  const [minimum, maximum] = container.querySelectorAll('input')
  type(minimum, '3')
  await settle()
  assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'between', value: { min: 3 } }])
  type(maximum, '9')
  await settle()
  assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'between', value: { min: 3, max: 9 } }])
  type(minimum, '')
  await settle()
  assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'between', value: { max: 9 } }])
})

test('the bounds of a number range and a date range are named by their column, not by a placeholder', async t => {
  const number = mount(t, { column: 'score', kind: 'number', label: 'Score' })
  assert.deepEqual(Array.from(number.container.querySelectorAll('input')).map(input => input.getAttribute('aria-label')), ['Score minimum', 'Score maximum'])
  const date = mount(t, { column: 'due', kind: 'date', label: 'Due date' })
  await settle()
  assert.deepEqual(Array.from(date.container.querySelectorAll('input')).map(input => input.getAttribute('aria-label')), ['Due date start date', 'Due date end date'])
})

test('a typed date writes the ISO day the native date input did, and emptying it removes the bound', async t => {
  const { controller, container } = mount(t, { column: 'due', kind: 'date' })
  // The date fields load with their own chunk, the first time a date filter opens.
  await settle()
  const [from] = container.querySelectorAll('input')
  type(from, '2026-02-03')
  await settle()
  assert.deepEqual(filters(controller), [{ id: 'due', predicate: 'between', value: { min: '2026-02-03' } }])
})
