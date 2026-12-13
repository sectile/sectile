import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import test, { after } from 'node:test'
import { Window } from 'happy-dom'
import { parse } from 'postcss'

globalThis.__VUE_DEVTOOLS_GLOBAL_HOOK__ ??= { emit() {} }
const window = new Window({ url: 'https://sectile.test/table' })
after(async () => {
  await window.happyDOM.abort()
  await window.happyDOM.close()
})
Object.assign(globalThis, {
  window, document: window.document, Node: window.Node, Element: window.Element, HTMLElement: window.HTMLElement,
  HTMLInputElement: window.HTMLInputElement, SVGElement: window.SVGElement, Event: window.Event, KeyboardEvent: window.KeyboardEvent,
  MutationObserver: window.MutationObserver, HTMLTableCellElement: window.HTMLTableCellElement,
  HTMLTableElement: window.HTMLTableElement, HTMLTableRowElement: window.HTMLTableRowElement,
  HTMLTableSectionElement: window.HTMLTableSectionElement, ResizeObserver: window.ResizeObserver,
})
const { createApp, h, nextTick } = await import('vue')
const { createDataTableComponents, useDataTable } = await import('@sectile/opus')

// The stylesheet the package ships, so a selector that no real element matches fails here and not in a browser.
// happy-dom does not read rules inside `@layer`, so the layers are unwrapped in their source order; the
// selectors, their specificity and their order are what a browser would match.
const sheet = parse(await readFile(new URL('../dist/styles.css', import.meta.url), 'utf8'))
sheet.walkAtRules('layer', layer => {
  if (layer.nodes) layer.replaceWith(layer.nodes)
  else layer.remove()
})
const style = document.createElement('style')
style.textContent = sheet.toString()
document.head.append(style)

const columns = [
  { id: 'name', capabilities: ['sort'] }, { id: 'score', capabilities: ['sort'] }, { id: 'team', capabilities: ['sort'] },
]
const rows = [{ kind: 'leaf', id: 'a', cells: { name: 'Alpha', score: 1, team: 'x' } }]
const response = request => ({
  protocolVersion: 1, requestID: request.requestID, sourceGeneration: request.sourceGeneration, queryRevision: request.queryRevision,
  expansionRevision: request.expansionRevision, viewRevision: request.requestID, access: request.access,
  matchingLeafCount: { kind: 'known', value: 1 }, visibleRowCount: { kind: 'known', value: 1 }, rows,
  columnSchema: { revision: request.columnSchemaRevision, columns, headers: [] }, removedRowIDs: [],
})
const rule = (columnID, direction) => ({ id: columnID, columnID, direction, comparator: 'text' })

async function mountHeaders(t, sort) {
  const controller = useDataTable({ source: response })
  assert.equal(controller.synchronizeView(response(controller.getSnapshot().state.requestState.pendingRequest)).ok, true)
  controller.dispatch({ type: 'set-sort', sort })
  const T = createDataTableComponents(controller)
  const container = document.createElement('div')
  document.body.append(container)
  const app = createApp({
    render: () => h(T.Provider, null, () => h(T.Root, { 'aria-label': 'Rows' }, () => h(T.Header, null, () => h(T.HeaderRow, null, () =>
      columns.map(({ id }) => h(T.ColumnHeader, { column: id }, () => h(T.SortTrigger, { column: id }))))))),
  })
  app.mount(container)
  t.after(() => { app.unmount(); container.remove() })
  await nextTick()
  const shown = {}
  const triggers = container.querySelectorAll('[data-part="column-header"] [data-part="sort-trigger"]')
  assert.equal(triggers.length, columns.length)
  for (const [index, { id }] of columns.entries()) {
    const trigger = triggers[index]
    const icon = name => trigger.querySelector(`.opus-tabular-column-action__${name}`)
    shown[id] = ['unsorted', 'ascending', 'descending'].filter(name => window.getComputedStyle(icon(name)).display !== 'none')
  }
  return { container, shown }
}

test('the arrow icons are not direct children of the sort trigger, so the rules reach them through the button content', async t => {
  const { container } = await mountHeaders(t, [rule('name', 'ascending')])
  const arrow = container.querySelector('.opus-tabular-column-action__ascending')
  assert.equal(arrow.matches('[data-part="sort-trigger"] > svg'), false)
  assert.equal(arrow.matches('[data-part="sort-trigger"] svg'), true)
})

test('the primary rule shows its own direction on its trigger', async t => {
  const ascending = await mountHeaders(t, [rule('name', 'ascending')])
  assert.deepEqual(ascending.shown.name, ['ascending'])
  const descending = await mountHeaders(t, [rule('name', 'descending')])
  assert.deepEqual(descending.shown.name, ['descending'])
})

test('a secondary rule shows its own direction although aria-sort stays on the primary header', async t => {
  const { container, shown } = await mountHeaders(t, [rule('name', 'descending'), rule('score', 'ascending'), rule('team', 'descending')])
  assert.equal(container.querySelectorAll('[aria-sort]').length, 1, 'aria-sort belongs to the primary header only')
  assert.deepEqual(shown.name, ['descending'])
  assert.deepEqual(shown.score, ['ascending'])
  assert.deepEqual(shown.team, ['descending'])
})

test('a column that no rule sorts keeps the neutral icon whatever the other rules say', async t => {
  const { shown } = await mountHeaders(t, [rule('name', 'ascending'), rule('score', 'descending')])
  assert.deepEqual(shown.team, ['unsorted'])
  const none = await mountHeaders(t, [])
  assert.deepEqual(none.shown, { name: ['unsorted'], score: ['unsorted'], team: ['unsorted'] })
})
