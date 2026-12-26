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
const { createApp, h, nextTick } = await import('vue')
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

test('the filter control reaches the date range statically, so a bundler that cannot split keeps the root closure equal to its subpaths', async () => {
  const { readFile } = await import('node:fs/promises')
  const built = await readFile(new URL('../dist/components/tabular/UITabularFilterControl.vue.js', import.meta.url), 'utf8')
  assert.equal(/\bimport\s*\(/u.test(built), false, 'esbuild wraps the closure of a dynamic import before it tree-shakes the importer')
  assert.match(built, /UITabularFilterDateRange/u)
})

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
  // A date range is a calendar named after the column, and it has no field to type into.
  const date = mount(t, { column: 'due', kind: 'date', label: 'Due date' })
  assert.equal(date.container.querySelectorAll('input[type="text"]').length, 0)
  assert.ok(date.container.querySelector('[data-scope="range-calendar"]'), 'the date filter draws a range calendar')
  assert.equal(date.container.querySelector('[data-scope="range-calendar"][role="grid"]').getAttribute('aria-label'), 'Due date')
})

test('the text filter is a search field that keeps the controller debounce, flushes on Enter and clears through its button', async t => {
  const { controller, container } = mount(t, { column: 'score', kind: 'text', label: 'Score text', debounce: 40 })
  const input = container.querySelector('input')
  assert.equal(input.type, 'search')
  assert.equal(input.getAttribute('aria-label'), 'Score text')
  const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }
  input.focus()
  input.value = 'abc'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  await drain()
  assert.deepEqual(filters(controller), [], 'the query waits for the pause')
  await new Promise(resolve => setTimeout(resolve, 80))
  assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'contains', value: 'abc' }])
  input.value = 'abcd'
  input.dispatchEvent(new window.Event('input', { bubbles: true }))
  await drain()
  assert.equal(filters(controller)[0].value, 'abc')
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }))
  await drain()
  assert.equal(filters(controller)[0].value, 'abcd', 'Enter filters at once')
  container.querySelector('.opus-clear-button').click()
  await drain()
  assert.equal(input.value, '')
  assert.deepEqual(filters(controller), [], 'clearing a settled search removes the filter at once')
})

test('clearing a query that the control applied after its own pause removes the filter at once', async t => {
  const { controller, container } = mount(t, { column: 'score', kind: 'text', label: 'Score text', debounce: 200 })
  const input = container.querySelector('input')
  const drain = async () => { for (let turn = 0; turn < 6; turn++) await nextTick(); await new Promise(resolve => setTimeout(resolve, 0)) }
  const typeAndWait = async text => {
    input.focus(); input.value = text
    input.dispatchEvent(new window.Event('input', { bubbles: true }))
    await new Promise(resolve => setTimeout(resolve, 280))
  }
  await typeAndWait('abc')
  assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'contains', value: 'abc' }], 'the pause applied the query without Enter or blur')
  container.querySelector('.opus-clear-button').click()
  await drain()
  assert.equal(input.value, ''); assert.deepEqual(filters(controller), [], 'the clear button does not wait for the pause')
  await typeAndWait('xyz')
  assert.equal(filters(controller)[0].value, 'xyz')
  input.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }))
  await drain()
  assert.equal(input.value, ''); assert.deepEqual(filters(controller), [], 'Escape clears the filter at once too')
})

test('bounds that name no range leave the calendar of a date filter empty and usable', async t => {
  for (const [min, max, granularity] of [
    ['2024-01-01', '2024-02-31'], ['2024-05-01', '2024-01-01'], ['0000-01-01', '2024-01-01'], ['2024-05-01', '2024-01-01', 'month'],
  ]) {
    const { controller, container } = mount(t, { column: 'due', kind: 'date', ...(granularity === undefined ? {} : { granularity }) })
    const set = controller.dispatch({ type: 'set-filters', filters: [{ scope: 'column', id: 'due', columnID: 'due', predicate: 'between', value: { min, max } }] })
    assert.equal(set.ok, true, JSON.stringify(set.error))
    await settle()
    // The years of the header mark the year in view.
    assert.equal(container.querySelectorAll('[role="gridcell"][aria-selected="true"]:not([data-scope="year-picker"])').length, 0, `${min} ${max}`)
    assert.ok(container.querySelectorAll('[role="gridcell"]').length >= 12)
  }
})

test('two picked days of the calendar write the ISO days the native date inputs did', async t => {
  const { controller, container } = mount(t, { column: 'due', kind: 'date' })
  const days = Array.from(container.querySelectorAll('[data-scope="range-calendar"] [data-part="cell"]:not([data-outside-month]):not([aria-disabled="true"])'))
  assert.ok(days.length >= 28, 'the calendar draws the days of a month')
  days[2].click()
  days[4].click()
  await settle()
  const [only] = filters(controller)
  assert.equal(only.id, 'due')
  assert.equal(only.predicate, 'between')
  assert.match(only.value.min, /^\d{4}-\d{2}-\d{2}$/)
  assert.match(only.value.max, /^\d{4}-\d{2}-\d{2}$/)
  assert.ok(only.value.min < only.value.max)
})

test('the choice filter draws a radio for Any and for each option, writes the picked value and removes the filter on Any', async t => {
  // Options named like the ways an Any entry could be spelled still pick themselves.
  const options = [{ value: 'a', label: 'A' }, { value: 'any', label: 'Option any' }, { value: '*', label: 'Option star' }]
  const { controller, container } = mount(t, { column: 'score', kind: 'choice', label: 'Score', options })
  const radios = () => Array.from(container.querySelectorAll('[role="radio"]'))
  assert.deepEqual(radios().map(radio => radio.textContent.trim()), ['Any', 'A', 'Option any', 'Option star'])
  assert.deepEqual(radios().map(radio => radio.getAttribute('aria-checked')), ['true', 'false', 'false', 'false'], 'without a filter, Any is the picked entry')
  for (const [index, value] of [[1, 'a'], [2, 'any'], [3, '*']]) {
    radios()[index].click()
    await settle()
    assert.deepEqual(filters(controller), [{ id: 'score', predicate: 'equals', value }])
    assert.deepEqual(radios().map(radio => radio.getAttribute('aria-checked')), radios().map((_, at) => String(at === index)))
  }
  radios()[0].click()
  await settle()
  assert.deepEqual(filters(controller), [], 'Any removes the filter')
  assert.equal(radios()[0].getAttribute('aria-checked'), 'true')
})
